import type { ReactNode } from "react";

import { SubNav } from "@/components/analytics/sub-nav";
import { t } from "@/lib/i18n/analytics";

export default function SpendLayout({ children }: { children: ReactNode }) {
  const nav = t.spend.nav;
  return (
    <div className="space-y-6">
      <SubNav label={t.spend.title} items={[
        { href: "/app/spend", label: nav.orders },
        { href: "/app/spend/invoices", label: nav.invoices },
        { href: "/app/spend/quotes", label: nav.quotes },
        { href: "/app/spend/budgets", label: nav.budgets },
        { href: "/app/spend/savings", label: nav.savings },
      ]} />
      {children}
    </div>
  );
}
