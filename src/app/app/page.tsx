import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { MonthChart } from "@/components/charts/month-chart";
import { RiskBadge, StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Section, Stat } from "@/components/shared/section";
import { fetchAll, loadSpend } from "@/lib/analytics/queries";
import { compare, defaultRange, monthlySeries } from "@/lib/analytics/spend";
import { must } from "@/lib/db";
import { addDays, daysBetween, formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { label } from "@/lib/i18n/en";
import { canReadSpend } from "@/lib/spend/access";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Overview" };

const SHOWN = 6;
const former = ["rejected", "offboarded"];
const current = ["approved", "approved_with_conditions", "active", "under_review"];

function Attention({ title, empty, items, restricted }: {
  title: string; empty: string; restricted?: boolean;
  items: { id: string; href: string; name: string; detail: string; badge?: ReactNode }[];
}) {
  return (
    <Section title={title} description={restricted || !items.length ? undefined : `${items.length} in total`}>
      {restricted ? <p className="text-muted-foreground text-sm">{t.overview.internalOnly}</p> : items.length ? (
        <ul className="divide-y">
          {items.slice(0, SHOWN).map((item) => (
            <li key={item.id}>
              <Link href={item.href} className="hover:bg-muted/50 flex items-start justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium">{item.name}</span>
                  <span className="text-muted-foreground block text-xs">{item.detail}</span>
                </span>
                {item.badge}
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground text-sm">{empty}</p>}
    </Section>
  );
}

export default async function OverviewPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const base = ctx.workspace.base_currency;
  const internal = ctx.role !== "requester";
  const money = canReadSpend(ctx.role);

  const [vendors, steps, evidence, renewals, findings, spend] = await Promise.all([
    fetchAll((a, b) => ctx.db.from("vendor_overview").select("id, name, status, tier, score, level, category").eq("workspace_id", ws).order("name").order("id").range(a, b)),
    must(ctx.db.from("approval_steps").select("id, role, delegated_to, due_date, label, request:approval_requests!inner(title, requested_by, status)")
      .eq("workspace_id", ws).eq("status", "pending").eq("request.status", "pending").order("due_date")),
    must(ctx.db.from("evidence_documents").select("id, title, vendor_id, expires_at").eq("workspace_id", ws).neq("status", "rejected").lte("expires_at", addDays(now, 60)).order("expires_at")),
    must(ctx.db.from("renewals").select("id, vendor_id, notice_deadline, auto_renewal, contract:contracts(title)")
      .eq("workspace_id", ws).neq("stage", "decided").gte("notice_deadline", now).lte("notice_deadline", addDays(now, 90)).order("notice_deadline")),
    must(ctx.db.from("findings").select("id, title, severity, status, vendor_id, due_date").eq("workspace_id", ws).in("status", ["open", "remediation"]).in("severity", ["critical", "high"])
      .order("due_date")),
    money ? loadSpend(ctx) : Promise.resolve([]),
  ]);

  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const vendorName = (id: string) => names.get(id) ?? "Unknown vendor";
  // Only steps this person can decide: their role or a delegation to them, never their own request.
  const mine = steps.filter((s) => s.request.requested_by !== ctx.staff.id && (s.delegated_to ? s.delegated_to === ctx.staff.id : s.role === ctx.role));
  const critical = vendors.filter((v) => !former.includes(v.status!) && (v.tier === "critical" || v.level === "critical"));
  const rated = vendors.filter((v) => current.includes(v.status!));
  const year = compare(spend, defaultRange(now));
  const urgent = mine.length + (internal ? renewals.filter((r) => daysBetween(now, r.notice_deadline) <= 30).length + evidence.filter((e) => e.expires_at! < now).length : 0);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${t.overview.eyebrow} · ${formatDate(now)}`}
        title={t.overview.title}
        description={urgent
          ? `${ctx.staff.name}, ${urgent} item${urgent === 1 ? " is" : "s are"} pressing: approvals on you${internal ? ", expired evidence and notice deadlines within 30 days" : ""}.`
          : `${ctx.staff.name}, nothing is pressing for your role today.`}
      />

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current vendors" value={<Link href="/app/vendors">{rated.length}</Link>} hint={`${vendors.length} on record`} />
        <Stat label="Waiting on you" value={<Link href="/app/tasks">{mine.length}</Link>} hint="Approval steps" />
        <Stat label="High and critical findings" value={internal ? findings.length : "—"} hint={internal ? "Open or in remediation" : "Restricted for your role"} />
        <Stat label={t.overview.spend} value={money ? <Link href="/app/analytics">{formatMoney(year.total, base, true)}</Link> : "—"}
          hint={!money ? "Restricted for your role" : year.change === null ? "No earlier year to compare" : `${year.change > 0 ? "+" : ""}${Math.round(year.change * 100)}% on the year before`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Attention title={t.overview.approvals} empty={t.overview.noApprovals} items={mine.map((s) => ({
          id: s.id, href: "/app/tasks", name: s.request.title, detail: `${s.label}${s.due_date ? ` · due ${formatDate(s.due_date)}` : ""}`,
          badge: s.due_date && s.due_date < now ? <StatusBadge status="expired" /> : undefined,
        }))} />
        <Attention title={t.overview.notice} empty={t.overview.noNotice} restricted={!internal} items={renewals.map((r) => ({
          id: r.id, href: `/app/renewals/${r.id}`, name: r.contract?.title ?? vendorName(r.vendor_id),
          detail: `${vendorName(r.vendor_id)} · notice by ${formatDate(r.notice_deadline)} (${daysBetween(now, r.notice_deadline)} days)${r.auto_renewal ? " · renews automatically" : ""}`,
        }))} />
        <Attention title={t.overview.evidence} empty={t.overview.noEvidence} restricted={!internal} items={evidence.map((e) => ({
          id: e.id, href: `/app/evidence/${e.id}`, name: e.title, detail: `${vendorName(e.vendor_id)} · ${e.expires_at! < now ? "expired" : "expires"} ${formatDate(e.expires_at)}`,
          badge: e.expires_at! < now ? <StatusBadge status="expired" /> : undefined,
        }))} />
        <Attention title={t.overview.findings} empty={t.overview.noFindings} restricted={!internal} items={[...findings]
          .sort((a, b) => Number(b.severity === "critical") - Number(a.severity === "critical"))
          .map((f) => ({
            id: f.id, href: `/app/vendors/${f.vendor_id}?tab=findings`, name: f.title,
            detail: `${vendorName(f.vendor_id)} · ${label(f.status)}${f.due_date ? ` · due ${formatDate(f.due_date)}` : ""}`, badge: <RiskBadge level={f.severity} />,
          }))} />
        <Attention title={t.overview.critical} empty={t.overview.noCritical} items={critical.map((v) => ({
          id: v.id!, href: `/app/vendors/${v.id}`, name: v.name!, detail: `${v.category} · ${label(v.status)}${v.tier === "critical" ? " · critical tier" : ""}`,
          badge: internal ? <RiskBadge level={v.level} score={v.score} /> : undefined,
        }))} />
        {internal && rated.length ? (
          <Section title={t.overview.riskMix} description={t.overview.riskMixNote}>
            <ul className="divide-y">
              {["critical", "high", "medium", "low", null].map((level) => {
                const count = rated.filter((v) => v.level === level).length;
                return (
                  <li key={level ?? "unknown"} className="flex items-center gap-3 py-2 text-sm">
                    <span className="w-28"><RiskBadge level={level} /></span>
                    <span aria-hidden className="bg-muted h-2 flex-1 overflow-hidden rounded-full"><span className="bg-foreground/60 block h-full" style={{ width: `${(count / rated.length) * 100}%` }} /></span>
                    <span className="w-8 text-right tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
          </Section>
        ) : null}
      </div>

      {money && spend.length ? (
        <Section title={t.overview.spend} action={<Link href="/app/analytics" className="text-sm underline underline-offset-4">Spend analytics</Link>}>
          <MonthChart title={t.overview.spend} currency={base} data={monthlySeries(spend, defaultRange(now))} labels={{ actual: "Last 12 months", previous: "Year before" }} />
        </Section>
      ) : null}
    </div>
  );
}
