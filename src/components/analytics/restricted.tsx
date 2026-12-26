import { EmptyState } from "@/components/shared/section";
import { t } from "@/lib/i18n/analytics";

export function SpendRestricted() {
  return <EmptyState title={t.restricted.title} description={t.restricted.body} />;
}
