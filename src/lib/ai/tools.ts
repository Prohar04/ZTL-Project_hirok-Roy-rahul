import "server-only";

import { z } from "zod";

import { concentrationOf } from "@/lib/analytics/concentration";
import { loadSpend, loadSupply } from "@/lib/analytics/queries";
import { firstOfMonth, forecast, groupSpend, inRange } from "@/lib/analytics/spend";
import { must } from "@/lib/db";
import { addDays, addMonths, daysBetween, formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";
import { canReadSpend } from "@/lib/spend/access";
import type { Ctx } from "@/lib/tenancy/context";

import type { Agent } from "./autonomy";
import { searchKnowledge } from "./knowledge";
import type { ReadIntent, Route } from "./router";

export type Citation = { label: string; href: string };
/** One tool result. Figures and links come from records; a model never writes into these. */
export type Block = {
  title: string;
  period?: string;
  facts: string[];
  estimates?: string[];
  forecasts?: string[];
  recommendations?: string[];
  citations?: Citation[];
};

type ReadTool<S extends z.ZodType> = {
  agent: Agent;
  description: string;
  input: S;
  fromRoute: (route: Route, prompt: string) => z.input<S>;
  run: (ctx: Ctx, input: z.output<S>) => Promise<Block>;
};
const define = <S extends z.ZodType>(tool: ReadTool<S>) => tool;

const vendorLink = (vendor: { id: string; name: string }) => ({ label: vendor.name, href: `/app/vendors/${vendor.id}` });
const unique = (citations: Citation[]) => citations.filter((c, i) => citations.findIndex((o) => o.href === c.href) === i).slice(0, 20);

/** Finds the vendor a sentence names. A full name is certain; a first word is a weaker match. */
export async function findVendor(ctx: Ctx, text: string) {
  const vendors = await must(ctx.db.from("vendors").select("id, name, tier").eq("workspace_id", ctx.workspace.id).limit(1000));
  const haystack = text.toLowerCase();
  const full = vendors.filter((v) => haystack.includes(v.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length);
  if (full[0]) return { vendor: full[0], confidence: 1, ambiguous: false };
  const partial = vendors.filter((v) => {
    const first = v.name.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    return first.length >= 4 && new RegExp(`\\b${first}\\b`).test(haystack);
  });
  if (partial.length === 1) return { vendor: partial[0], confidence: 0.6, ambiguous: false };
  return { vendor: null, confidence: 0, ambiguous: partial.length > 1 };
}

const expiredEvidence = define({
  agent: "assessment",
  description: "Vendors whose evidence documents have expired and have no newer valid replacement.",
  input: z.object({ tier: z.enum(["critical", "high", "any"]).default("any") }),
  fromRoute: (route) => ({ tier: route.tier ?? ("any" as const) }),
  async run(ctx, { tier }) {
    const now = today(ctx.workspace.timezone);
    const documents = await must(
      ctx.db
        .from("evidence_documents")
        .select("id, title, type, status, expires_at, vendor:vendors(id, name, tier)")
        .eq("workspace_id", ctx.workspace.id)
        .neq("status", "rejected")
        .limit(1000),
    );
    const isExpired = (d: (typeof documents)[number]) => d.status === "expired" || Boolean(d.expires_at && d.expires_at < now);
    const expired = documents.filter(
      (d) =>
        isExpired(d) &&
        d.vendor &&
        (tier === "any" || d.vendor.tier === tier) &&
        !documents.some((other) => other.vendor?.id === d.vendor?.id && other.type === d.type && !isExpired(other)),
    );
    const vendors = new Set(expired.map((d) => d.vendor!.id));
    return {
      title: tier === "any" ? "Expired evidence" : `Expired evidence at ${tier} vendors`,
      period: `As of ${formatDate(now)}`,
      facts: expired.length
        ? [
            `${vendors.size} vendor(s) have ${expired.length} expired document(s) with no valid replacement.`,
            ...expired.slice(0, 20).map((d) => `${d.vendor!.name}: ${d.title} (${label(d.type)}), expired ${formatDate(d.expires_at)}.`),
          ]
        : [`No ${tier === "any" ? "" : `${tier} `}vendor has expired evidence without a valid replacement.`],
      recommendations: expired.length ? ["Request current versions. Until then those factors are scored as unknown, not low risk."] : [],
      citations: unique(expired.map((d) => ({ label: `${d.vendor!.name}: ${d.title}`, href: `/app/evidence/${d.id}` }))),
    };
  },
});

const renewals = define({
  agent: "contract",
  description: "Contracts ending within a number of days, split by whether notice can still be given.",
  input: z.object({ days: z.number().int().min(1).max(730).default(90) }),
  fromRoute: (route) => ({ days: route.days }),
  async run(ctx, { days }) {
    const now = today(ctx.workspace.timezone);
    const until = addDays(now, days);
    const rows = await must(
      ctx.db
        .from("renewals")
        .select("id, end_date, notice_deadline, auto_renewal, dates_verified, contract:contracts(id, title, value, currency), vendor:vendors(id, name)")
        .eq("workspace_id", ctx.workspace.id)
        .neq("stage", "decided")
        .gte("end_date", now)
        .lte("end_date", until)
        .order("notice_deadline"),
    );
    const open = rows.filter((r) => r.notice_deadline >= now);
    const missed = rows.filter((r) => r.notice_deadline < now);
    const line = (r: (typeof rows)[number]) =>
      `${r.vendor?.name}: ${r.contract?.title}, ends ${formatDate(r.end_date)}${r.auto_renewal ? ", renews automatically" : ""}${
        r.contract?.value ? `, ${formatMoney(Number(r.contract.value), r.contract.currency)}` : ""
      }${r.dates_verified ? "" : " (dates not yet verified)"}`;
    return {
      title: `Renewals in the next ${days} days`,
      period: `${formatDate(now)} to ${formatDate(until)}`,
      facts: [
        `${rows.length} contract(s) end in this window; notice can still be given on ${open.length}.`,
        ...open.map((r) => `Can still cancel: ${line(r)}. Notice by ${formatDate(r.notice_deadline)} (${daysBetween(now, r.notice_deadline)} days left).`),
        ...missed.map((r) => `Notice date passed: ${line(r)}. Deadline was ${formatDate(r.notice_deadline)}.`),
      ],
      recommendations: open.filter((r) => r.auto_renewal).length
        ? ["Decide on the automatically renewing contracts before their notice dates; a person must send any notice."]
        : [],
      citations: unique(rows.map((r) => ({ label: `${r.vendor?.name}: ${r.contract?.title}`, href: `/app/contracts/${r.contract?.id}` }))),
    };
  },
});

type ScoreRow = { key: string; label: string; value: number; status: string; contribution: number };

const scoreChange = define({
  agent: "assessment",
  description: "Why a vendor's risk score changed, factor by factor. Give the vendor name, or omit it for the largest recent increase.",
  input: z.object({ vendor: z.string().max(200).default("") }),
  fromRoute: (_route, prompt) => ({ vendor: prompt }),
  async run(ctx, { vendor: text }) {
    const title = "Risk score change";
    let { vendor } = await findVendor(ctx, text);
    let note = "";
    if (!vendor) {
      const recent = await must(
        ctx.db
          .from("risk_scores")
          .select("score, previous_score, vendor:vendors(id, name, tier)")
          .eq("workspace_id", ctx.workspace.id)
          .not("previous_score", "is", null)
          .order("computed_at", { ascending: false })
          .limit(300),
      );
      const rise = recent.filter((r) => r.score > r.previous_score!).sort((a, b) => b.score - b.previous_score! - (a.score - a.previous_score!))[0];
      if (!rise?.vendor) return { title, facts: ["No recent score increase is recorded. Name a vendor to see its history."] };
      vendor = rise.vendor;
      note = "No vendor was named, so this is the largest recent increase.";
    }
    const [latest, previous] = await must(
      ctx.db
        .from("risk_scores")
        .select("score, level, reason, computed_at, model_version, breakdown, inputs")
        .eq("vendor_id", vendor.id)
        .order("computed_at", { ascending: false })
        .limit(2),
    );
    if (!latest) return { title, facts: [`${vendor.name} has not been scored yet.`], citations: [vendorLink(vendor)] };
    const before = new Map(((previous?.breakdown ?? []) as ScoreRow[]).map((r) => [r.key, r]));
    const changes = (latest.breakdown as ScoreRow[]).filter((r) => {
      const old = before.get(r.key);
      return previous && (!old || old.value !== r.value || old.status !== r.status);
    });
    const conditions = (latest.inputs as { conditions?: { confirmedSanctions?: boolean; openCriticalFinding?: boolean; override?: { reason: string } | null } }).conditions;
    return {
      title: `${title}: ${vendor.name}`,
      period: previous ? `${formatDate(previous.computed_at.slice(0, 10))} to ${formatDate(latest.computed_at.slice(0, 10))}` : `Scored ${formatDate(latest.computed_at.slice(0, 10))}`,
      facts: [
        ...(note ? [note] : []),
        previous
          ? `Score ${previous.score} → ${latest.score} (${label(latest.level)}), formula model version ${latest.model_version}.`
          : `Score ${latest.score} (${label(latest.level)}). There is no earlier score to compare.`,
        `Recorded reason: ${latest.reason}`,
        ...changes.map((r) => {
          const old = before.get(r.key);
          return `${r.label}: ${old ? `${old.value} (${old.status})` : "not scored"} → ${r.value} (${r.status}), now contributes ${r.contribution} points.`;
        }),
        ...(conditions?.confirmedSanctions ? ["A confirmed sanctions match sets a minimum score of 90."] : []),
        ...(conditions?.openCriticalFinding ? ["An open critical finding sets a minimum score of 75."] : []),
        ...(conditions?.override ? [`An approved override applies: ${conditions.override.reason}`] : []),
      ],
      recommendations: changes.some((r) => r.status !== "known") ? ["Collect current evidence for the unknown or expired factors."] : [],
      citations: [vendorLink(vendor)],
    };
  },
});

const missingClause = define({
  agent: "contract",
  description: "Active contracts that lack a given clause.",
  input: z.object({
    clause: z
      .enum(["breach_notification", "audit_rights", "liability_cap", "indemnities", "data_protection", "termination_rights", "payment_terms", "governing_law", "sla"])
      .default("breach_notification"),
  }),
  fromRoute: (route) => ({ clause: route.clause as "breach_notification" }),
  async run(ctx, { clause }) {
    const contracts = await must(
      ctx.db
        .from("contracts")
        .select("id, title, vendor:vendors(name), contract_clauses(clause_type, assessment), contract_fields(key, status, value)")
        .eq("workspace_id", ctx.workspace.id)
        .eq("status", "active")
        .limit(500),
    );
    const state = contracts.map((contract) => {
      const found = contract.contract_clauses.find((c) => c.clause_type === clause);
      const field = contract.contract_fields.find((f) => f.key === clause);
      if (found) return { contract, state: found.assessment === "missing" ? "missing" : "present" };
      if (field) return { contract, state: field.status === "not_found" || !field.value ? "missing" : "present" };
      return { contract, state: "not_reviewed" };
    });
    const missing = state.filter((s) => s.state === "missing");
    const unreviewed = state.filter((s) => s.state === "not_reviewed");
    const name = label(clause).toLowerCase();
    const line = (s: (typeof state)[number]) => `${s.contract.vendor?.name}: ${s.contract.title}`;
    return {
      title: `Contracts without a ${name} clause`,
      period: `Active contracts as of ${formatDate(today(ctx.workspace.timezone))}`,
      facts: [
        `${missing.length} of ${contracts.length} active contract(s) have no ${name} clause.`,
        ...missing.map((s) => `Missing: ${line(s)}.`),
        ...(unreviewed.length ? [`${unreviewed.length} contract(s) have not been analysed for this clause, so nothing is claimed about them.`] : []),
      ],
      recommendations: missing.length ? ["Add the playbook fallback wording at the next amendment or renewal. This is not legal advice."] : [],
      citations: unique(missing.map((s) => ({ label: line(s), href: `/app/contracts/${s.contract.id}` }))),
    };
  },
});

export async function overdueAssignments(ctx: Ctx, vendorId?: string) {
  let query = ctx.db
    .from("questionnaire_assignments")
    .select("id, title, due_date, status, reminder_count, vendor:vendors(id, name, tier)")
    .eq("workspace_id", ctx.workspace.id)
    .in("status", ["sent", "in_progress", "clarification"])
    .lt("due_date", today(ctx.workspace.timezone))
    .order("due_date")
    .limit(20);
  if (vendorId) query = query.eq("vendor_id", vendorId);
  return must(query);
}

const overdueQuestionnaires = define({
  agent: "assessment",
  description: "Questionnaires past their due date that vendors have not submitted.",
  input: z.object({}),
  fromRoute: () => ({}),
  async run(ctx) {
    const rows = await overdueAssignments(ctx);
    const now = today(ctx.workspace.timezone);
    return {
      title: "Overdue questionnaires",
      period: `As of ${formatDate(now)}`,
      facts: rows.length
        ? rows.map((r) => `${r.vendor?.name}: ${r.title}, due ${formatDate(r.due_date)} (${daysBetween(r.due_date!, now)} days ago), ${r.reminder_count} reminder(s) sent.`)
        : ["No questionnaire is overdue."],
      recommendations: rows.length ? ["Ask me to send reminders for overdue questionnaires."] : [],
      citations: unique(rows.map((r) => ({ label: `${r.vendor?.name}: ${r.title}`, href: `/app/vendors/${r.vendor?.id}?tab=questionnaires` }))),
    };
  },
});

const spend = define({
  agent: "analytics",
  description: "Spend by vendor and category, concentration, single-source and fourth-party exposure.",
  input: z.object({ months: z.number().int().min(1).max(36).default(12) }),
  fromRoute: () => ({ months: 12 }),
  async run(ctx, { months }) {
    const title = "Spend and concentration";
    if (!canReadSpend(ctx.role)) {
      return { title, facts: [`Your current role (${label(ctx.role)}) cannot see spend. This is not the same as zero spend. Switch role in the header.`] };
    }
    const now = today(ctx.workspace.timezone);
    const range = { from: addMonths(firstOfMonth(now), 1 - months), to: now };
    // The same loaders and formulas as the analytics page, so the figures agree.
    const [all, [vendors, relationships]] = await Promise.all([loadSpend(ctx), loadSupply(ctx)]);
    const rows = inRange(all, range);
    const money = (value: number) => formatMoney(value, ctx.workspace.base_currency);
    const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
    const period = `${formatDate(range.from)} to ${formatDate(range.to)}, ${ctx.workspace.base_currency}`;
    const page = { label: "Procurement and spend", href: "/app/spend" };
    if (!rows.length) return { title, period, facts: ["No spend is recorded in this period."], citations: [page] };

    const { totalSpend, topVendors, topFiveShare, hhi, singleSource, sharedProviders } = concentrationOf(rows, vendors, relationships);
    const projected = forecast(all, now);
    const top = topVendors[0];
    return {
      title,
      period,
      facts: [
        `Total recorded spend: ${money(totalSpend)} across ${topVendors.length} vendor(s).`,
        ...topVendors.slice(0, 5).map((v) => `${v.name}: ${money(v.amount)} (${percent(v.share)}).`),
        `The top five vendors hold ${percent(topFiveShare)} of spend; concentration index (HHI) ${hhi} of 10,000.`,
        ...groupSpend(rows, "category").slice(0, 3).map((g) => `Category ${g.label}: ${money(g.amount)} (${percent(g.share)}).`),
        `${singleSource.length} single-source vendor(s): ${singleSource.map((v) => v.name).join(", ") || "none"}.`,
        ...sharedProviders.slice(0, 3).map((p) => `${p.name} is behind ${p.vendors.length} of your vendors.`),
      ],
      forecasts: projected
        ? [
            `Trend projection from ${projected.basedOn} complete months: ${projected.points.map((p) => `${p.month} ${money(p.amount)}`).join(", ")}. It assumes the straight-line trend continues and ignores seasonality.`,
          ]
        : ["No forecast: fewer than six complete months of spend."],
      recommendations: [
        ...(top.share > 0.25 ? [`${top.name} holds more than a quarter of spend: plan an alternative or a contingency.`] : []),
        ...(singleSource.length ? ["Confirm a continuity plan for each single-source vendor."] : []),
      ],
      citations: unique([
        ...topVendors.slice(0, 5).map((v) => vendorLink({ id: v.vendorId, name: v.name })),
        ...singleSource.slice(0, 5).map((v) => vendorLink({ id: v.vendorId, name: v.name })),
        page,
      ]),
    };
  },
});

const portfolio = define({
  agent: "analytics",
  description: "The highest-risk vendors with their current scores.",
  input: z.object({}),
  fromRoute: () => ({}),
  async run(ctx) {
    const rows = await must(
      ctx.db
        .from("vendor_overview")
        .select("id, name, score, level, open_findings")
        .eq("workspace_id", ctx.workspace.id)
        .in("level", ["critical", "high"])
        .order("score", { ascending: false })
        .limit(15),
    );
    return {
      title: "Highest-risk vendors",
      period: `As of ${formatDate(today(ctx.workspace.timezone))}`,
      facts: rows.length
        ? rows.map((r) => `${r.name}: ${r.score} (${label(r.level)}), ${r.open_findings} open finding(s).`)
        : ["No vendor is scored high or critical."],
      citations: rows.map((r) => vendorLink({ id: r.id!, name: r.name! })),
    };
  },
});

export const readTools: Record<ReadIntent, ReadTool<z.ZodType>> = {
  expired_evidence: expiredEvidence,
  renewals,
  score_change: scoreChange,
  missing_clause: missingClause,
  overdue_questionnaires: overdueQuestionnaires,
  spend,
  portfolio,
} as unknown as Record<ReadIntent, ReadTool<z.ZodType>>;

export async function knowledgeBlock(ctx: Ctx, question: string): Promise<Block> {
  const passages = await searchKnowledge(ctx, question);
  return {
    title: "From your knowledge base",
    facts: passages.length
      ? passages.map((p) => `${p.title}: ${p.text.slice(0, 400)}${p.text.length > 400 ? "…" : ""}`)
      : ["Nothing in your records or knowledge base answers this. Try one of the example questions."],
    citations: passages.map((p) => ({ label: p.title, href: `/app/knowledge#${p.id}` })),
  };
}
