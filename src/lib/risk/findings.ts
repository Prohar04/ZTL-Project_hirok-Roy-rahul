import "server-only";

import { z } from "zod";

import { generateStructured, untrusted } from "@/lib/ai/provider";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { openApproval } from "@/lib/workflow/approvals";
import { notify, runAutomations } from "@/lib/workflow/events";
import type { Ctx } from "@/lib/tenancy/context";
import type { Json, Tables, TablesInsert } from "@/types/database";

import { evidencePages } from "./documents";
import { domains, quoteOnPage, ruleFindings, severities } from "./pure";
import { rescoreVendor } from "./rescore";

/** Everything that follows a finding becoming real: score floor, automations and the owner's notice. */
export async function onFindingOpened(ctx: Ctx, finding: Tables<"findings">) {
  await rescoreVendor(ctx, finding.vendor_id, `Finding opened: ${finding.title}`);
  await runAutomations(ctx, { trigger: "finding_opened", key: finding.id, vendorId: finding.vendor_id, fields: { severity: finding.severity, domain: finding.domain } });
  await notify(ctx, {
    title: `${finding.severity} finding: ${finding.title}`, staffId: finding.owner_id, role: finding.owner_id ? undefined : "risk_analyst",
    link: `/app/vendors/${finding.vendor_id}`, dedupeKey: `finding:${finding.id}`,
  });
}

export async function createFinding(ctx: Ctx, input: Omit<TablesInsert<"findings">, "workspace_id" | "status" | "source">) {
  const finding = await must(ctx.sys().from("findings").insert({ ...input, workspace_id: ctx.workspace.id, status: "open", source: "manual" }).select("*").single());
  await onFindingOpened(ctx, finding);
  return finding.id;
}

export async function getFinding(ctx: Ctx, id: string) {
  return must(ctx.sys().from("findings").select("*").eq("id", id).eq("workspace_id", ctx.workspace.id).single());
}

const allowedFrom = { confirm: ["draft"], dismiss: ["draft", "open", "remediation"], close: ["open", "remediation", "accepted"], reopen: ["closed", "dismissed"] } as const;
const becomes = { confirm: "open", dismiss: "dismissed", close: "closed", reopen: "open" } as const;

export async function moveFinding(ctx: Ctx, id: string, action: keyof typeof becomes, reason: string) {
  const finding = await getFinding(ctx, id);
  if (!(allowedFrom[action] as readonly string[]).includes(finding.status)) {
    throw new ApiError(409, "wrong_status", `A ${finding.status} finding cannot be ${becomes[action]}. Reload the page.`);
  }
  const updated = await must(
    ctx.sys({ reason }).from("findings").update({ status: becomes[action], ...(action === "confirm" ? { confirmed_by: ctx.staff.id } : {}) }).eq("id", id).select("*").single(),
  );
  if (action === "confirm") await onFindingOpened(ctx, updated);
  else await rescoreVendor(ctx, finding.vendor_id, `Finding ${becomes[action]}: ${finding.title}`);
}

export async function addRemediation(ctx: Ctx, findingId: string, input: { title: string; owner_id?: string | null; due_date?: string | null; notes?: string | null }) {
  const finding = await getFinding(ctx, findingId);
  if (!["open", "remediation"].includes(finding.status)) throw new ApiError(409, "wrong_status", "Only an open finding can take remediation actions.");
  const db = ctx.sys();
  await must(db.from("remediation_actions").insert({ ...input, workspace_id: ctx.workspace.id, finding_id: findingId }));
  await must(db.from("findings").update({ status: "remediation" }).eq("id", findingId));
}

/** A time-limited acceptance of one finding. The named acceptor, never the requester, decides it. */
export async function requestException(ctx: Ctx, input: { findingId: string; rationale: string; expiresAt: string; acceptorId: string }) {
  const finding = await getFinding(ctx, input.findingId);
  if (!["open", "remediation"].includes(finding.status)) throw new ApiError(409, "wrong_status", "Only an open finding can be excepted.");
  if (input.expiresAt <= today(ctx.workspace.timezone)) throw new ApiError(400, "past_date", "An exception must expire in the future.");
  if (input.acceptorId === ctx.staff.id) throw new ApiError(400, "segregation_of_duties", "Name someone else to accept the exception.");
  const db = ctx.sys({ reason: input.rationale });
  const acceptor = await must(db.from("staff").select("id, role").eq("id", input.acceptorId).eq("workspace_id", ctx.workspace.id).eq("active", true).single());
  if (acceptor.role === "requester") throw new ApiError(400, "wrong_role", "A requester cannot accept risk.");
  const pending = await must(db.from("risk_exceptions").select("id").eq("finding_id", finding.id).in("status", ["requested", "accepted"]).limit(1));
  if (pending.length) throw new ApiError(409, "duplicate", "This finding already has an exception requested or in force.");

  const exception = await must(db.from("risk_exceptions").insert({
    workspace_id: ctx.workspace.id, vendor_id: finding.vendor_id, finding_id: finding.id,
    rationale: input.rationale, requested_by: ctx.staff.id, expires_at: input.expiresAt,
  }).select("id").single());
  const requestId = await openApproval(ctx, { subject: "risk_exception", subjectId: exception.id, title: `Risk exception until ${input.expiresAt}: ${finding.title}`, vendorId: finding.vendor_id });
  const steps = await must(db.from("approval_steps").select("id, group_no").eq("request_id", requestId).order("group_no", { ascending: false }));
  await must(db.from("approval_steps").update({ delegated_to: acceptor.id }).in("id", steps.filter((s) => s.group_no === steps[0]?.group_no).map((s) => s.id)));
  await notify(ctx, { title: `You are named to accept a risk exception: ${finding.title}`, staffId: acceptor.id, link: "/app/tasks", dedupeKey: `exception:${exception.id}` });
}

const drafted = z.object({
  findings: z.array(z.object({
    title: z.string(), description: z.string(), domain: z.enum(domains), severity: z.enum(severities),
    documentId: z.string(), page: z.number().int(), quote: z.string(), confidence: z.number(),
  })),
});

/** AI (or rules) drafts from evidence. Drafts whose quote is not on the cited page are dropped. */
export async function draftFindings(ctx: Ctx, assessmentId: string) {
  const assessment = await must(ctx.sys().from("assessments").select("vendor_id, status").eq("id", assessmentId).eq("workspace_id", ctx.workspace.id).single());
  if (assessment.status === "completed") throw new ApiError(409, "completed", "This assessment is complete.");
  const documents = await evidencePages(ctx, assessment.vendor_id);
  if (!documents.length) throw new ApiError(400, "no_evidence", "There is no readable, current evidence for this vendor yet.");

  const { data, provider } = await generateStructured(ctx, {
    agent: "assessment", kind: "draft_findings", schema: drafted, input: { assessmentId },
    system:
      "Draft risk findings for a reviewer, only where the evidence itself reports a control gap, exception or obligation not met. " +
      "Each finding cites one documentId and page, with `quote` copied exactly from that page. Return an empty list when nothing is reported.",
    prompt: documents.flatMap((d) => d.pages.map((text, i) => untrusted(`documentId=${d.documentId} page=${i + 1}`, text))).join("\n"),
    rules: () => ({ findings: ruleFindings(documents) }),
  });

  const db = ctx.sys({ actor: "ai" });
  const known = await must(db.from("findings").select("citation").eq("vendor_id", assessment.vendor_id));
  const seen = new Set(known.map((f) => (f.citation as { quote?: string } | null)?.quote).filter(Boolean));
  const rows = data.findings.flatMap((f) => {
    const doc = documents.find((d) => d.documentId === f.documentId);
    if (!doc || !quoteOnPage(doc.pages, f.page, f.quote) || seen.has(f.quote)) return [];
    seen.add(f.quote);
    return [{
      workspace_id: ctx.workspace.id, vendor_id: assessment.vendor_id, assessment_id: assessmentId,
      title: f.title.slice(0, 160), description: f.description.slice(0, 2000), domain: f.domain, severity: f.severity,
      status: "draft", source: provider === "model" ? "ai" : "rules", confidence: Math.min(1, Math.max(0, f.confidence)),
      citation: { evidence_id: doc.documentId, title: doc.title, page: f.page, quote: f.quote } as NonNullable<Json>,
    }];
  });
  if (rows.length) await must(db.from("findings").insert(rows));
  return { drafted: rows.length, dropped: data.findings.length - rows.length, provider };
}
