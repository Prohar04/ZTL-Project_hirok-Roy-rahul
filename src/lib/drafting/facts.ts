import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addDays, addMonths, formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";
import type { Ctx } from "@/lib/tenancy/context";

import type { Fact } from "./compose";

// Every query runs as the acting role (ctx.db) and names the workspace: the visitor belongs to two tenants.

export async function vendorOf(ctx: Ctx, vendorId: string) {
  return must(ctx.db.from("vendors").select("*").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
}

async function findingFacts(ctx: Ctx, vendorId: string, section: string): Promise<Fact[]> {
  const findings = await must(
    ctx.db.from("findings").select("id, title, severity, status, due_date").eq("workspace_id", ctx.workspace.id).eq("vendor_id", vendorId).in("status", ["open", "remediation"]).order("severity").limit(20),
  );
  return findings.map((f) => ({
    section,
    label: `Finding: ${f.title}`,
    text: `${f.title} (${f.severity}${f.due_date ? `, due ${formatDate(f.due_date)}` : ""})`,
    href: `/app/vendors/${vendorId}`,
  }));
}

export async function remediationFacts(ctx: Ctx, vendorId: string): Promise<Fact[]> {
  const evidence = await must(
    ctx.db.from("evidence_documents").select("id, title, expires_at").eq("workspace_id", ctx.workspace.id).eq("vendor_id", vendorId).eq("status", "expired").limit(10),
  );
  return [
    ...(await findingFacts(ctx, vendorId, "Open findings")),
    ...evidence.map((e) => ({ section: "Expired evidence", label: `Evidence: ${e.title}`, text: `${e.title} expired on ${formatDate(e.expires_at)}; please send a current copy`, href: `/app/evidence/${e.id}` })),
  ];
}

export async function contractFacts(ctx: Ctx, renewalId: string, external: boolean): Promise<Fact[]> {
  const ws = ctx.workspace.id;
  const renewal = await must(ctx.db.from("renewals").select("*, contract:contracts!inner(*), vendor:vendors!inner(name)").eq("id", renewalId).eq("workspace_id", ws).single());
  const { contract } = renewal;
  const href = `/app/contracts/${contract.id}`;
  const fields = await must(ctx.db.from("contract_fields").select("key, label, quote, page, status").eq("workspace_id", ws).eq("contract_id", contract.id).in("key", ["notice_period_days", "auto_renewal", "termination_rights"]));
  const section = "The agreement";
  const facts: Fact[] = [
    { section, label: `Contract: ${contract.title}`, text: `${contract.title} with ${renewal.vendor.name}`, href },
    { section, label: "Contract end date", text: `The current term ends on ${formatDate(renewal.end_date)}${renewal.dates_verified ? "" : " (date not yet verified)"}`, href },
    { section, label: "Notice deadline", text: `The last day to give notice is ${formatDate(renewal.notice_deadline)}${renewal.auto_renewal ? "; the contract otherwise renews automatically" : ""}`, href },
    ...fields.filter((f) => f.quote && f.status !== "not_found").map((f) => ({ section: "Relevant wording", label: `${f.label}, page ${f.page}`, text: `“${f.quote!.replace(/\s+/g, " ")}”`, href })),
  ];
  if (external) return facts;

  const clauses = await must(ctx.db.from("contract_clauses").select("title, assessment, fallback_wording").eq("workspace_id", ws).eq("contract_id", contract.id).in("assessment", ["unacceptable", "missing"]).eq("status", "open"));
  const since = addMonths(today(ctx.workspace.timezone), -12);
  const spend = await must(ctx.db.from("spend_records").select("amount").eq("workspace_id", ws).eq("vendor_id", renewal.vendor_id).gte("period", since));
  const breaches = await must(ctx.db.from("sla_metrics").select("metric, period, target, actual").eq("workspace_id", ws).eq("vendor_id", renewal.vendor_id).eq("breached", true).gte("period", since).limit(8));
  if (renewal.decision) facts.push({ section: "Decision", label: "Renewal decision", text: `${renewal.stage === "decided" ? "Approved" : "Proposed"} decision: ${renewal.decision}. ${renewal.decision_reason ?? ""}`.trim(), href: `/app/renewals/${renewalId}` });
  facts.push(...clauses.map((c) => ({ section: "Points to negotiate", label: `Playbook: ${c.title}`, text: `${c.title} is ${c.assessment}. Proposed wording: ${c.fallback_wording ?? "none recorded"}`, href })));
  if (contract.value !== null) facts.push({ section: "Commercials", label: "Contract value", text: `Contract value ${formatMoney(Number(contract.value), contract.currency)}`, href });
  if (spend.length) facts.push({ section: "Commercials", label: "Spend records, last 12 months", text: `Recorded spend in the last 12 months: ${formatMoney(spend.reduce((s, r) => s + Number(r.amount), 0), ctx.workspace.base_currency)}`, href: `/app/vendors/${renewal.vendor_id}` });
  facts.push(...breaches.map((m) => ({ section: "Service performance", label: `SLA: ${m.metric} ${formatDate(m.period)}`, text: `${m.metric}: ${m.actual} against a target of ${m.target} (${formatDate(m.period)})`, href: `/app/vendors/${renewal.vendor_id}` })));
  facts.push(...(await findingFacts(ctx, renewal.vendor_id, "Open findings")));
  return facts;
}

async function profileFacts(ctx: Ctx, vendorId: string, section?: string): Promise<Fact[]> {
  const ws = ctx.workspace.id;
  const vendor = await vendorOf(ctx, vendorId);
  const href = `/app/vendors/${vendorId}`;
  const [scores, reviews, contracts, incidents] = await Promise.all([
    must(ctx.db.from("risk_scores").select("score, level, computed_at").eq("workspace_id", ws).eq("vendor_id", vendorId).order("computed_at", { ascending: false }).limit(1)),
    must(ctx.db.from("performance_reviews").select("quality, delivery, support").eq("workspace_id", ws).eq("vendor_id", vendorId).limit(8)),
    must(ctx.db.from("contracts").select("id, title, value, currency, end_date").eq("workspace_id", ws).eq("vendor_id", vendorId).limit(5)),
    must(ctx.db.from("incidents").select("title, severity, status, occurred_on").eq("workspace_id", ws).eq("vendor_id", vendorId).order("occurred_on", { ascending: false }).limit(5)),
  ]);
  const s = section ?? vendor.name;
  const facts: Fact[] = [
    { section: s, label: `${vendor.name}: vendor record`, text: `${vendor.name}: ${vendor.category}, ${vendor.tier ?? "no"} tier, status ${label(vendor.status)}${vendor.single_source ? ", single source" : ""}`, href },
  ];
  if (scores[0]) facts.push({ section: s, label: `${vendor.name}: risk score`, text: `Risk score ${scores[0].score} (${scores[0].level}) on ${formatDate(scores[0].computed_at.slice(0, 10))}`, href });
  if (reviews.length) facts.push({ section: s, label: `${vendor.name}: performance reviews`, text: `Average performance ${(reviews.reduce((a, r) => a + (r.quality + r.delivery + r.support) / 3, 0) / reviews.length).toFixed(1)} of 5 over ${reviews.length} reviews`, href });
  facts.push(...contracts.map((c) => ({ section: s, label: `Contract: ${c.title}`, text: `${c.title}${c.value === null ? "" : `, ${formatMoney(Number(c.value), c.currency)}`}${c.end_date ? `, ends ${formatDate(c.end_date)}` : ""}`, href: `/app/contracts/${c.id}` })));
  facts.push(...incidents.map((i) => ({ section: s, label: `Incident: ${i.title}`, text: `Incident ${i.title} (${i.severity}, ${i.status}) on ${formatDate(i.occurred_on)}`, href })));
  facts.push(...(await findingFacts(ctx, vendorId, s)));
  return facts;
}

export async function comparisonFacts(ctx: Ctx, vendorIds: string[]) {
  return (await Promise.all(vendorIds.map((id) => profileFacts(ctx, id)))).flat();
}

export async function auditFacts(ctx: Ctx, vendorId: string): Promise<Fact[]> {
  const ws = ctx.workspace.id;
  const href = `/app/vendors/${vendorId}`;
  const [history, assessments, approvals, evidence, exceptions] = await Promise.all([
    must(ctx.db.from("vendor_status_history").select("*").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at").limit(30)),
    must(ctx.db.from("assessments").select("id, title, status, decision, decided_at").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at").limit(10)),
    must(ctx.db.from("approval_requests").select("title, status, created_at").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at").limit(20)),
    must(ctx.db.from("evidence_documents").select("id, title, type, status, expires_at").eq("workspace_id", ws).eq("vendor_id", vendorId).limit(30)),
    must(ctx.db.from("risk_exceptions").select("rationale, status, expires_at").eq("workspace_id", ws).eq("vendor_id", vendorId).limit(10)),
  ]);
  const returned = evidence.filter((e) => e.type === "access_removal" || e.type === "data_return");
  return [
    ...(await profileFacts(ctx, vendorId, "Vendor")),
    ...history.map((h) => ({ section: "Status history", label: `Status change ${formatDate(h.created_at.slice(0, 10))}`, text: `${label(h.from_status)} to ${label(h.to_status)}: ${h.reason ?? "no reason recorded"}`, href })),
    ...assessments.map((a) => ({ section: "Assessments", label: `Assessment: ${a.title}`, text: `${a.title}: ${label(a.status)}${a.decision ? `, decision ${label(a.decision)}` : ""}`, href: `/app/assessments/${a.id}` })),
    ...approvals.map((a) => ({ section: "Approvals", label: `Approval: ${a.title}`, text: `${a.title}: ${label(a.status)} (raised ${formatDate(a.created_at.slice(0, 10))})`, href })),
    ...exceptions.map((e) => ({ section: "Risk exceptions", label: "Risk exception", text: `${e.rationale} (${e.status}, expires ${formatDate(e.expires_at)})`, href })),
    ...evidence.map((e) => ({ section: "Evidence", label: `Evidence: ${e.title}`, text: `${e.title}: ${label(e.type)}, ${label(e.status)}${e.expires_at ? `, expires ${formatDate(e.expires_at)}` : ""}`, href: `/app/evidence/${e.id}` })),
    ...(returned.length ? [] : [{ section: "Offboarding", label: "Offboarding evidence", text: "No access-removal or data-return evidence is recorded", href }]),
  ];
}

export async function boardFacts(ctx: Ctx): Promise<Fact[]> {
  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const [vendors, scores, findings, expired, renewals, incidents, exceptions, spend] = await Promise.all([
    must(ctx.db.from("vendors").select("id, name, tier, status, single_source").eq("workspace_id", ws)),
    must(ctx.db.from("risk_scores").select("vendor_id, score, level").eq("workspace_id", ws).order("computed_at", { ascending: false }).limit(1000)),
    must(ctx.db.from("findings").select("severity, due_date").eq("workspace_id", ws).in("status", ["open", "remediation"])),
    must(ctx.db.from("evidence_documents").select("id").eq("workspace_id", ws).eq("status", "expired")),
    must(ctx.db.from("renewals").select("id, notice_deadline, auto_renewal, contract:contracts!inner(title)").eq("workspace_id", ws).neq("stage", "decided").gte("notice_deadline", now).lte("notice_deadline", addDays(now, 90)).order("notice_deadline")),
    must(ctx.db.from("incidents").select("id").eq("workspace_id", ws).eq("status", "open")),
    must(ctx.db.from("risk_exceptions").select("id").eq("workspace_id", ws).eq("status", "accepted")),
    must(ctx.db.from("spend_records").select("amount").eq("workspace_id", ws).gte("period", addMonths(now, -12)).limit(5000)),
  ]);
  if (!vendors.length) throw new ApiError(400, "no_data", "There are no vendors to report on.");
  const live = vendors.filter((v) => !["rejected", "offboarded"].includes(v.status));
  const latest = new Map<string, (typeof scores)[number]>();
  for (const s of scores) if (!latest.has(s.vendor_id)) latest.set(s.vendor_id, s);
  const worst = live.flatMap((v) => { const s = latest.get(v.id); return s && (s.level === "critical" || s.level === "high") ? [{ ...v, ...s }] : []; }).sort((a, b) => b.score - a.score);
  const count = (severity: string) => findings.filter((f) => f.severity === severity).length;
  const overdue = findings.filter((f) => f.due_date && f.due_date < now).length;
  const facts: Fact[] = [
    { section: "Portfolio", label: "Vendor inventory", text: `${live.length} vendors, of which ${live.filter((v) => v.tier === "critical").length} critical tier and ${live.filter((v) => v.single_source).length} single source`, href: "/app/vendors" },
    { section: "Risk", label: "Latest risk scores", text: `${worst.length} vendors score high or critical`, href: "/app/vendors" },
    ...worst.slice(0, 8).map((v) => ({ section: "Risk", label: `${v.name}: risk score`, text: `${v.name}: ${v.score} (${v.level}), ${v.tier ?? "untiered"} tier`, href: `/app/vendors/${v.id}` })),
    { section: "Findings and exceptions", label: "Open findings", text: `Open findings: ${count("critical")} critical, ${count("high")} high, ${count("medium")} medium, ${count("low")} low; ${overdue} past due`, href: "/app/assessments" },
    { section: "Findings and exceptions", label: "Accepted exceptions", text: `${exceptions.length} risk exceptions are currently accepted`, href: "/app/assessments" },
    { section: "Operations", label: "Expired evidence", text: `${expired.length} evidence documents have expired`, href: "/app/evidence" },
    { section: "Operations", label: "Open incidents", text: `${incidents.length} supplier incidents are open`, href: "/app/analytics" },
    { section: "Renewals in 90 days", label: "Renewal register", text: `${renewals.length} notice deadlines fall in the next 90 days`, href: "/app/renewals" },
    ...renewals.slice(0, 8).map((r) => ({ section: "Renewals in 90 days", label: `Renewal: ${r.contract.title}`, text: `${r.contract.title}: notice by ${formatDate(r.notice_deadline)}${r.auto_renewal ? ", auto-renews" : ""}`, href: `/app/renewals/${r.id}` })),
  ];
  if (spend.length) facts.push({ section: "Spend", label: "Spend records, last 12 months", text: `Recorded supplier spend in the last 12 months: ${formatMoney(spend.reduce((s, r) => s + Number(r.amount), 0), ctx.workspace.base_currency)}`, href: "/app/spend" });
  return facts;
}
