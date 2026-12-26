import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n/analytics";

/** A plain GET form: the server re-renders for the chosen dates. */
export function DateFilter({ from, to }: { from: string; to: string }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-2" key={`${from}:${to}`}>
      <label className="space-y-1 text-xs">
        <span className="text-muted-foreground block">{t.analytics.from}</span>
        <Input type="date" name="from" defaultValue={from} max={to} />
      </label>
      <label className="space-y-1 text-xs">
        <span className="text-muted-foreground block">{t.analytics.to}</span>
        <Input type="date" name="to" defaultValue={to} />
      </label>
      <Button type="submit" variant="outline">{t.analytics.apply}</Button>
    </form>
  );
}
