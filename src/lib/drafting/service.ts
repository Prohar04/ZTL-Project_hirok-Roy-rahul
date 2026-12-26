import "server-only";

import { z } from "zod";

import { generateStructured, untrusted } from "@/lib/ai/provider";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";
import { openApproval } from "@/lib/workflow/approvals";
import type { Json, Tables } from "@/types/database";

import { citationsValid, composeDraft, type Fact } from "./compose";
import { auditFacts, boardFacts, comparisonFacts, contractFacts, remediationFacts, vendorOf } from "./facts";
import { draftKindLabels, externalKinds, type DraftKind } from "./kinds";

type Draft = { kind: Tables<"drafts">["kind"]; vendorId?: string; renewalId?: string; instructions?: string; vendorIds?: string[] };

async function gather(ctx: Ctx, input: Draft): Promise<{ subject: string; vendorId: string | null; facts: Fact[] }> {
  const kind = input.kind as DraftKind;
  const renewal = input.renewalId
    ? await must(ctx.db.from("renewals").select("id, vendor_id, stage, decision").eq("id", input.renewalId).eq("workspace_id", ctx.workspace.id).single())
    : null;
  if (kind === "board_report") return { subject: ctx.workspace.name, vendorId: null, facts: await boardFacts(ctx) };
  if (kind === "vendor_comparison") {
    const ids = [...new Set(input.vendorIds ?? [])];
    if (ids.length < 2 || ids.length > 5) throw new ApiError(400, "invalid_input", "Choose between two and five vendors to compare.");
    const names = await Promise.all(ids.map(async (id) => (await vendorOf(ctx, id)).name));
    return { subject: names.join(", "), vendorId: null, facts: await comparisonFacts(ctx, ids) };
  }

  const wanted = renewal?.vendor_id ?? input.vendorId;
  if (!wanted) throw new ApiError(400, "invalid_input", "Choose a vendor for this draft.");
  const vendor = await vendorOf(ctx, wanted);
  const leaving = vendor.status === "offboarding" || vendor.status === "offboarded";
  const approved = renewal?.stage === "decided" ? renewal.decision : null;
  if (kind === "renewal_notice" && approved !== "renew") {
    throw new ApiError(409, "not_decided", "A renewal notice needs an approved decision to renew.");
  }
  if (kind === "termination_notice" && !leaving && approved !== "exit" && approved !== "replace") {
    throw new ApiError(409, "not_decided", "A termination notice needs an approved decision to exit or replace, or a vendor in offboarding.");
  }
  const facts =
    kind === "remediation_request" ? await remediationFacts(ctx, vendor.id)
    : kind === "audit_pack" ? await auditFacts(ctx, vendor.id)
    : renewal ? await contractFacts(ctx, renewal.id, externalKinds.includes(kind))
    : kind === "termination_notice" ? [{ section: "The relationship", label: `${vendor.name}: vendor record`, text: `Our relationship with ${vendor.legal_name ?? vendor.name} is being ended`, href: `/app/vendors/${vendor.id}` }]
    : await comparisonFacts(ctx, [vendor.id]);
  return { subject: vendor.name, vendorId: vendor.id, facts };
}

/** Writes a source-cited draft from workspace records and returns its id. */
export async function createDraft(ctx: Ctx, input: Draft): Promise<string> {
  const kind = input.kind as DraftKind;
  const { subject, vendorId, facts } = await gather(ctx, input);
  const template = composeDraft(kind, subject, facts, input.instructions);
  let text = template;
  let byModel = false;
  // The audit pack is a record, not prose: it is always assembled exactly from the facts.
  if (kind !== "audit_pack") {
    try {
      const { data, provider } = await generateStructured(ctx, {
        agent: kind === "remediation_request" ? "assessment" : "analytics",
        kind: `draft_${kind}`,
        schema: z.object({ title: z.string(), body: z.string() }),
        system:
          `Write a ${draftKindLabels[kind].toLowerCase()}. Plain text, "## " for headings, "- " for bullets. ` +
          "Use only the numbered facts and cite each statement as [n]. Never say anything was sent or delivered. " +
          (externalKinds.includes(kind) ? "It goes to the supplier: courteous, and nothing beyond the facts." : "It is an internal document. Separate facts from recommendations."),
        prompt: [`Subject: ${subject}`, untrusted("facts", facts.map((f, i) => `[${i + 1}] (${f.section}) ${f.text}`).join("\n")), input.instructions ? `Reviewer instructions: ${input.instructions}` : ""].join("\n"),
        rules: () => template,
        input: { kind, vendorId },
      });
      if (provider === "model" && data.body.trim() && citationsValid(data.body, facts.length)) {
        text = { title: data.title.slice(0, 200) || template.title, body: data.body.slice(0, 20_000) };
        byModel = true;
      }
    } catch (error) {
      // Paused AI or a rate limit: the deterministic draft stands.
      if (!(error instanceof ApiError)) throw error;
    }
  }

  const row = await must(ctx.sys({ actor: byModel ? "ai" : "human" }).from("drafts").insert({
    workspace_id: ctx.workspace.id, kind, vendor_id: vendorId, renewal_id: input.renewalId ?? null,
    title: text.title, body: text.body, ai_generated: byModel, created_by: ctx.staff.id,
    citations: facts.map((f, i) => ({ n: i + 1, label: f.label, href: f.href })) as unknown as NonNullable<Json>,
  }).select("id").single());
  return row.id;
}

/** Moves a draft from one of `from` to a new state, or fails: a stale page cannot skip a step. */
async function move(ctx: Ctx, id: string, from: string[], patch: Partial<Tables<"drafts">>, message: string) {
  const rows = await must(ctx.sys().from("drafts").update(patch as never).eq("id", id).eq("workspace_id", ctx.workspace.id).in("status", from).select("*"));
  if (!rows[0]) throw new ApiError(409, "wrong_state", message);
  return rows[0] as Tables<"drafts">;
}

export async function editDraft(ctx: Ctx, id: string, title: string, body: string) {
  await move(ctx, id, ["draft", "rejected"], { title, body, status: "draft" }, "Only a draft or rejected draft can be edited.");
}

export async function submitDraft(ctx: Ctx, id: string) {
  const draft = await move(ctx, id, ["draft"], { status: "pending_approval", approved_by: null }, "Only a draft can be submitted.");
  try {
    const vendor = draft.vendor_id ? await vendorOf(ctx, draft.vendor_id) : null;
    await openApproval(ctx, { subject: "outbound_draft", subjectId: id, title: `Approve: ${draft.title}`, vendorId: draft.vendor_id, tier: vendor?.tier, sensitive: Boolean(vendor?.data_types.length) });
  } catch (error) {
    const { error: revert } = await ctx.sys().from("drafts").update({ status: "draft" }).eq("id", id).eq("workspace_id", ctx.workspace.id);
    // Logged, not thrown: the approval failure is the error the user needs.
    if (revert) console.error("Draft left pending without an approval:", id, revert.message);
    throw error;
  }
}

/** Nothing leaves the platform: this records that the approved text would have been sent. */
export async function simulateSend(ctx: Ctx, id: string) {
  await move(ctx, id, ["approved"], { status: "sent_simulated", sent_at: new Date().toISOString() }, "Only an approved draft can be sent.");
}
