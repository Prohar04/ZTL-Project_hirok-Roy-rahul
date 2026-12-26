"use client";

import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatMoney } from "@/lib/domain/money";

export type MonthPoint = { month: string; actual?: number; previous?: number; forecast?: number };
type Series = "actual" | "previous" | "forecast";

const monthName = (month: unknown) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${String(month)}-01T00:00:00Z`));

/**
 * One scale, one hue: recorded values solid, the earlier period grey for context, a forecast dashed so it
 * can never read as recorded. Without `currency` the values are plain numbers.
 */
export function MonthChart({ data, labels, currency, kind = "bar", title }: {
  data: MonthPoint[]; labels: Partial<Record<Series, string>>; currency?: string; kind?: "bar" | "line"; title: string;
}) {
  const config: ChartConfig = {
    actual: { label: labels.actual, color: "var(--chart-1)" },
    previous: { label: labels.previous, color: "var(--muted-foreground)" },
    forecast: { label: labels.forecast, color: "var(--chart-1)" },
  };
  const present = (["actual", "previous", "forecast"] as const).filter((key) => data.some((d) => d[key] !== undefined));
  const value = (n: number, compact = false) => (currency ? formatMoney(n, currency, compact) : String(n));

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full" role="img" aria-label={title}>
      <ComposedChart data={data} margin={{ left: 4, right: 8, top: 8 }} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickFormatter={monthName} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(n: number) => value(n, true)} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, items) => monthName(items?.[0]?.payload?.month)}
              formatter={(n, name) => (
                <span className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as string]?.label}</span>
                  <span className="font-mono tabular-nums">{value(Number(n))}</span>
                </span>
              )}
            />
          }
        />
        {present.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
        {present.includes("actual") && kind === "bar" ? <Bar dataKey="actual" fill="var(--color-actual)" radius={[4, 4, 0, 0]} maxBarSize={24} /> : null}
        {present.includes("actual") && kind === "line" ? <Line dataKey="actual" stroke="var(--color-actual)" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} /> : null}
        {present.includes("previous") ? <Line dataKey="previous" stroke="var(--color-previous)" strokeWidth={2} dot={false} /> : null}
        {present.includes("forecast") ? <Line dataKey="forecast" stroke="var(--color-forecast)" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 4, fill: "var(--background)" }} /> : null}
      </ComposedChart>
    </ChartContainer>
  );
}
