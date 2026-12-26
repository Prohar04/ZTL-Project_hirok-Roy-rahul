import Link from "next/link";

import { RiskBadge, StatusBadge } from "@/components/shared/badges";
import { EmptyState, Facts, Section } from "@/components/shared/section";
import type { ReviewPack } from "@/lib/contracts/renewal";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";

function List({ items, empty }: { items: React.ReactNode[]; empty: string }) {
  if (!items.length) return <p className="text-muted-foreground text-sm">{empty}</p>;
  return <ul className="divide-y text-sm">{items.map((item, i) => <li key={i} className="flex flex-wrap items-center gap-2 py-1.5">{item}</li>)}</ul>;
}

export function ReviewPackSections({ pack, baseCurrency, seesSpend }: { pack: ReviewPack; baseCurrency: string; seesSpend: boolean }) {
  const spent = pack.spend.reduce((sum, s) => sum + Number(s.amount), 0);
  const value = pack.renewal.contract.base_value;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Spend, last 12 months" description="Recorded spend, not a forecast.">
        {!seesSpend ? (
          <p className="text-muted-foreground text-sm">Your current role cannot see spend.</p>
        ) : pack.spend.length ? (
          <Facts items={[["Recorded spend", formatMoney(spent, baseCurrency)], ["Contract value", value === null ? null : formatMoney(Number(value), baseCurrency)], ["Months with records", new Set(pack.spend.map((s) => s.period)).size]]} />
        ) : (
          <EmptyState title="No spend recorded" />
        )}
      </Section>
      <Section title="Performance">
        <List
          empty="No reviews, service levels or incidents recorded."
          items={[
            ...pack.reviews.slice(0, 4).map((r) => <span key={r.id}>{formatDate(r.period)}: quality {r.quality}/5, delivery {r.delivery}/5, support {r.support}/5</span>),
            ...pack.sla.filter((m) => m.breached).slice(0, 4).map((m) => <span key={m.id}>SLA breach: {m.metric} {m.actual} vs {m.target} ({formatDate(m.period)})</span>),
            ...pack.incidents.slice(0, 4).map((i) => <span key={i.id}>Incident: {i.title} ({formatDate(i.occurred_on)}) <StatusBadge status={i.status} /></span>),
          ]}
        />
      </Section>
      <Section title="Risk trend and open findings">
        <List
          empty="No scores recorded."
          items={pack.scores.map((s) => <><RiskBadge level={s.level} score={s.score} /> <span>{formatDate(s.computed_at.slice(0, 10))}: {s.reason}</span></>)}
        />
        <h3 className="mt-3 text-sm font-medium">Open and accepted findings</h3>
        <List empty="None." items={pack.findings.map((f) => <><span>{f.title}</span> <StatusBadge status={f.severity} /> <StatusBadge status={f.status} /></>)} />
      </Section>
      <Section title="Contract gaps and obligations">
        <List empty="No open playbook gaps." items={pack.clauses.map((c) => <><span>{c.title}</span> <StatusBadge status={c.assessment} /></>)} />
        <h3 className="mt-3 text-sm font-medium">Open obligations</h3>
        <List empty="None." items={pack.obligations.map((o) => <span key={o.id}>{o.title} (due {formatDate(o.due_date)})</span>)} />
      </Section>
      <Section title="Alternatives" description="Approved vendors in the same category, and quotes on file." className="lg:col-span-2">
        <List
          empty="No approved alternative is recorded."
          items={[
            ...pack.alternatives.map((a) => <><Link href={`/app/vendors/${a.id}`} className="underline underline-offset-4">{a.name}</Link> <StatusBadge status={a.status} /></>),
            ...(seesSpend ? pack.quotes.map((q) => <span key={q.id}>Quote: {q.request_title}, {formatMoney(Number(q.amount), q.currency)} for {q.term_months} months, valid until {formatDate(q.valid_until)}</span>) : []),
          ]}
        />
      </Section>
    </div>
  );
}
