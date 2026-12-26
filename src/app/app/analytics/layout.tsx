import type { ReactNode } from "react";

import { SubNav } from "@/components/analytics/sub-nav";
import { t } from "@/lib/i18n/analytics";

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const nav = t.analytics.nav;
  return (
    <div className="space-y-6">
      <SubNav label={t.analytics.title} items={[
        { href: "/app/analytics", label: nav.spend },
        { href: "/app/analytics/suppliers", label: nav.suppliers },
        { href: "/app/analytics/exposure", label: nav.exposure },
        { href: "/app/analytics/operations", label: nav.operations },
      ]} />
      {children}
    </div>
  );
}
