"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatMoney } from "@/lib/domain/money";

const short = (label: string) => (label.length > 20 ? `${label.slice(0, 19)}…` : label);

/** Ranked horizontal bars for one measure. Pair it with a table that carries the exact values and links. */
export function RankChart({ data, currency, title }: { data: { label: string; amount: number }[]; currency?: string; title: string }) {
  const value = (n: number, compact = false) => (currency ? formatMoney(n, currency, compact) : String(n));
  return (
    <ChartContainer config={{ amount: { label: title, color: "var(--chart-1)" } }} className="aspect-auto w-full" style={{ height: data.length * 32 + 24 }} role="img" aria-label={title}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 16 }} accessibilityLayer>
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(n: number) => value(n, true)} />
        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={140} tickFormatter={short} interval={0} />
        <ChartTooltip content={<ChartTooltipContent hideIndicator formatter={(n) => <span className="font-mono tabular-nums">{value(Number(n))}</span>} />} />
        <Bar dataKey="amount" fill="var(--color-amount)" radius={[0, 4, 4, 0]} maxBarSize={20} />
      </BarChart>
    </ChartContainer>
  );
}
