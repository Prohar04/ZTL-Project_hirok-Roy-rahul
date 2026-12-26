import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { can, type Permission } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { sendReminder } from "@/lib/questionnaires/service";
import { rescoreVendor } from "@/lib/risk/rescore";
import type { Ctx } from "@/lib/tenancy/context";
import { createTask } from "@/lib/workflow/events";
import type { Json, Tables } from "@/types/database";

import { outcomeFor, resolvePolicy, type ActionCategory, type Agent } from "./autonomy";
import { assertAiAvailable } from "./provider";
import type { Route, WriteIntent } from "./router";
import { findVendor, overdueAssignments } from "./tools";

export const MAX_ATTEMPTS = 3;

/** One thing a write tool would change. The vendor tier and confidence come from records, not from a model. */
type Target = { target: string; title: string; tier?: string | null; confidence: number; data: Record<string, string | number | null> };
type Done = { message: string; skipped?: boolean; taskId?: string };

type WriteTool = {
  agent: Agent;
  category: ActionCategory;
  permission: Permission;
  description: string;
  input: z.ZodType<Record<string, unknown>>;
  fromRoute: (route: Route, prompt: string) => Record<string, unknown>;
  plan: (ctx: Ctx, input: Record<string, unknown>, prompt: string) => Promise<Target[] | string>;
  execute: (ctx: Ctx, data: Target["data"], key: string) => Promise<Done>;
};

export const writeTools: Record<WriteIntent, WriteTool> = {
  send_reminders: {
    agent: "assessment",
    category: "reminder",
    permission: "questionnaire.manage",
    description: "Send a reminder (simulated email) for every overdue questionnaire.",
    input: z.object({}),
    fromRoute: () => ({}),
    async plan(ctx, _input, prompt) {
      const { vendor } = await findVendor(ctx, prompt);
      const rows = await overdueAssignments(ctx, vendor?.id);
      if (!rows.length) return "No questionnaire is overdue, so there is nothing to remind.";
      return rows.map((r) => ({
        target: r.id,
        title: `Send a questionnaire reminder to ${r.vendor?.name}`,
        tier: r.vendor?.tier ?? null,
        confidence: 0.95,
        data: { assignmentId: r.id },
      }));
    },
    async execute(ctx, data) {
      const result = await sendReminder(ctx, String(data.assignmentId));
      return { message: result.message, skipped: !result.sent };
    },
  },
  create_task: {
    agent: "monitoring",
    category: "task",
    permission: "task.manage",
    description: "Create one task, optionally about a named vendor.",
    input: z.object({ title: z.string().trim().min(3).max(120), dueInDays: z.number().int().min(0).max(365).default(7) }),
    fromRoute: (route) => ({ title: route.taskTitle ?? "Follow up", dueInDays: 7 }),
    async plan(ctx, input, prompt) {
      const { vendor, confidence, ambiguous } = await findVendor(ctx, prompt);
      return [
        {
          target: "task",
          title: `Create task "${input.title}"${vendor ? ` for ${vendor.name}` : ""}`,
          tier: vendor ? vendor.tier : undefined,
          confidence: vendor ? confidence : ambiguous ? 0.4 : 0.9,
          data: { title: String(input.title), vendorId: vendor?.id ?? null, dueInDays: Number(input.dueInDays ?? 7) },
        },
      ];
    },
    async execute(ctx, data, key) {
      const vendorId = data.vendorId ? String(data.vendorId) : null;
      await createTask(ctx, {
        title: String(data.title),
        vendor_id: vendorId,
        link: vendorId ? `/app/vendors/${vendorId}` : null,
        assignee_id: ctx.staff.id,
        source: "ai",
        dedupe_key: `ai:${key}`,
        dueInDays: Number(data.dueInDays),
      });
      // Read it back: success is only reported for a row that exists.
      const task = await must(ctx.sys().from("tasks").select("id, due_date").eq("workspace_id", ctx.workspace.id).eq("dedupe_key", `ai:${key}`).single());
      return { message: `Task created, due ${task.due_date}.`, taskId: task.id };
    },
  },
  rescore: {
    agent: "assessment",
    category: "scoring",
    permission: "assessment.manage",
    description: "Recalculate one vendor's score with the deterministic formula. It cannot set or override a score.",
    input: z.object({}),
    fromRoute: () => ({}),
    async plan(ctx, _input, prompt) {
      const { vendor, confidence } = await findVendor(ctx, prompt);
      if (!vendor) return "Name the vendor whose score should be recalculated.";
      return [{ target: vendor.id, title: `Recalculate the score for ${vendor.name}`, tier: vendor.tier, confidence, data: { vendorId: vendor.id } }];
    },
    async execute(ctx, data) {
      const result = await rescoreVendor(ctx, String(data.vendorId), "Recalculated by the AI assistant on request");
      return { message: `Score ${result.previous ?? "not set"} → ${result.score} (${result.level})${result.changed ? "" : ", unchanged"}.` };
    },
  },
};

type Action = Tables<"ai_actions">;
type ActionInput = { title: string; data: Target["data"]; target: string; confidence: number };
type ActionOutput = { message?: string; attempts?: number; taskId?: string; undoneAt?: string };

/** Writes made for the AI are audited as AI, whoever's session carries them. */
const asAi = (ctx: Ctx): Ctx => ({ ...ctx, sys: (options) => ctx.sys({ actor: "ai", reason: "AI assistant action", ...options }) });

async function setAction(ctx: Ctx, id: string, patch: { status?: string; output?: ActionOutput }) {
  await must(
    ctx.sys({ actor: "ai" }).from("ai_actions")
      .update({ status: patch.status, output: patch.output as NonNullable<Json> | undefined })
      .eq("id", id)
      .eq("workspace_id", ctx.workspace.id),
  );
}

/** Runs one action. The row reads `failed` until the change is verified, so a crash never looks like success. */
async function perform(ctx: Ctx, action: Action) {
  const tool = writeTools[action.tool as WriteIntent];
  const input = action.input as ActionInput;
  const attempts = ((action.output as ActionOutput | null)?.attempts ?? 0) + 1;
  await setAction(ctx, action.id, { status: "failed", output: { attempts, message: "Started but not confirmed." } });
  try {
    const done = await tool.execute(asAi(ctx), input.data, action.idempotency_key);
    await setAction(ctx, action.id, { status: done.skipped ? "blocked" : "executed", output: { attempts, message: done.message, taskId: done.taskId } });
    return !done.skipped;
  } catch (error) {
    console.error("AI tool failed:", action.tool, error);
    const message = error instanceof ApiError ? error.message : "The tool failed. Nothing is reported as done.";
    await setAction(ctx, action.id, { status: "failed", output: { attempts, message } });
    return false;
  }
}

/** Plans a write tool and, per target, records, queues for approval or runs it according to policy. */
export async function propose(ctx: Ctx, run: { taskId: string; requestId: string }, intent: WriteIntent, input: Record<string, unknown>, prompt: string): Promise<string> {
  const tool = writeTools[intent];
  if (!can(ctx.role, tool.permission)) return `Your current role cannot do this (${intent.replaceAll("_", " ")}). Nothing was changed.`;
  const targets = await tool.plan(ctx, tool.input.parse(input), prompt);
  if (typeof targets === "string") return targets;

  const db = ctx.sys({ actor: "ai" });
  const [policies, waiting] = await Promise.all([
    must(db.from("ai_policies").select("*").eq("workspace_id", ctx.workspace.id)),
    must(db.from("ai_actions").select("input").eq("workspace_id", ctx.workspace.id).eq("tool", intent).eq("status", "pending_approval")),
  ]);
  const notes: string[] = [];
  for (const item of targets) {
    // One task per request, one reminder or score per target: replaying a request repeats nothing.
    const key = `${run.requestId}:${intent}${intent === "create_task" ? "" : `:${item.target}`}`;
    const seen = await must(db.from("ai_actions").select("id").eq("workspace_id", ctx.workspace.id).eq("idempotency_key", key));
    if (seen.length) continue;
    if (intent !== "create_task" && waiting.some((w) => (w.input as ActionInput).target === item.target)) {
      notes.push(`${item.title}: already waiting for approval.`);
      continue;
    }
    const policy = resolvePolicy(policies, { agent: tool.agent, category: tool.category, tier: item.tier });
    const outcome = outcomeFor(policy, item.confidence);
    const message =
      outcome === "observe" ? "Observe level: noted only, nothing changed."
      : outcome === "recommend" ? "Recommend level: recommended, nothing changed."
      : outcome === "approval" ? "Waiting for approval by another member."
      : "Starting.";
    const action = await must(
      db.from("ai_actions").insert({
        workspace_id: ctx.workspace.id,
        task_id: run.taskId,
        tool: intent,
        level: policy.level,
        idempotency_key: key,
        status: outcome === "approval" ? "pending_approval" : outcome === "execute" ? "failed" : "blocked",
        input: { title: item.title, data: item.data, target: item.target, confidence: item.confidence } satisfies ActionInput,
        output: { message, attempts: 0 },
      }).select("*").single(),
    );
    if (outcome === "approval") {
      await must(db.from("ai_approvals").insert({ workspace_id: ctx.workspace.id, action_id: action.id, title: item.title, requested_by: ctx.staff.id }));
    }
    if (outcome === "execute") await perform(ctx, action);
  }
  return notes.join(" ") || "Recorded. The action list shows what happened.";
}

export async function loadAction(ctx: Ctx, id: string) {
  const action = await must(ctx.sys().from("ai_actions").select("*").eq("id", id).eq("workspace_id", ctx.workspace.id).single());
  const tool = writeTools[action.tool as WriteIntent];
  if (!tool) throw new ApiError(400, "unknown_tool", "This action uses a tool that no longer exists.");
  if (!can(ctx.role, tool.permission)) throw new ApiError(403, "forbidden", "Your current role cannot decide this action. Switch role in the header.");
  return action;
}

async function settle(ctx: Ctx, taskId: string) {
  const db = ctx.sys({ actor: "ai" });
  const pending = await must(db.from("ai_actions").select("id").eq("task_id", taskId).eq("status", "pending_approval").limit(1));
  if (!pending.length) await must(db.from("ai_tasks").update({ status: "completed" }).eq("id", taskId).eq("status", "needs_approval"));
}

export async function decideAction(ctx: Ctx, id: string, decision: "approve" | "reject" | "retry" | "undo") {
  const action = await loadAction(ctx, id);
  const output = (action.output ?? {}) as ActionOutput;
  const db = ctx.sys();
  const ws = ctx.workspace.id;

  if (decision === "undo") {
    if (action.tool !== "create_task" || action.status !== "executed" || !output.taskId || output.undoneAt) {
      throw new ApiError(409, "cannot_undo", "Only a task the assistant created, and that is still open, can be undone.");
    }
    const cancelled = await must(db.from("tasks").update({ status: "cancelled" }).eq("id", output.taskId).eq("workspace_id", ws).eq("status", "open").select("id"));
    if (!cancelled.length) throw new ApiError(409, "cannot_undo", "That task is no longer open.");
    await setAction(ctx, id, { output: { ...output, undoneAt: new Date().toISOString(), message: "Undone: the task was cancelled." } });
    return "Task cancelled";
  }

  const approval = await must(db.from("ai_approvals").select("requested_by, status").eq("action_id", id).eq("workspace_id", ws));
  if (decision === "reject") {
    const claimed = await must(
      db.from("ai_approvals").update({ status: "rejected", decided_by: ctx.staff.id, decided_at: new Date().toISOString() })
        .eq("action_id", id).eq("workspace_id", ws).in("status", ["pending", "failed"]).select("id"),
    );
    if (!claimed.length) throw new ApiError(409, "already_decided", "This was already decided.");
    await setAction(ctx, id, { status: "rejected", output: { ...output, message: "Rejected. Nothing was changed." } });
    await settle(ctx, action.task_id);
    return "Rejected";
  }

  await assertAiAvailable(ctx);
  if ((output.attempts ?? 0) >= MAX_ATTEMPTS) throw new ApiError(409, "retry_limit", `This action already failed ${MAX_ATTEMPTS} times.`);
  if (approval.length) {
    if (approval[0].requested_by === ctx.staff.id) {
      throw new ApiError(403, "own_request", "You asked for this, so another member must approve it. Switch role in the header.");
    }
    const claimed = await must(
      db.from("ai_approvals").update({ status: "approved", decided_by: ctx.staff.id, decided_at: new Date().toISOString() })
        .eq("action_id", id).eq("workspace_id", ws).in("status", ["pending", "failed"]).select("id"),
    );
    if (!claimed.length) throw new ApiError(409, "already_decided", "This was already decided.");
  } else {
    // An autonomous action that failed: the timestamp check stops two retries running at once.
    const claimed = await must(
      db.from("ai_actions").update({ status: "failed" }).eq("id", id).eq("status", "failed").eq("updated_at", action.updated_at).select("id"),
    );
    if (decision !== "retry" || !claimed.length) throw new ApiError(409, "not_retryable", "This action cannot be run again.");
  }
  const ok = await perform(ctx, action);
  if (!ok && approval.length) await must(db.from("ai_approvals").update({ status: "failed" }).eq("action_id", id).eq("workspace_id", ws));
  await settle(ctx, action.task_id);
  const after = await must(db.from("ai_actions").select("output").eq("id", id).single());
  const message = (after.output as ActionOutput).message ?? "";
  if (!ok) throw new ApiError(422, "tool_failed", message);
  return message;
}
