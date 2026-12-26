import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/section";
import { en } from "@/lib/i18n/en";

/** Requesters see vendor status, not contract terms. RLS hides the rows; this says why. */
export function Restricted({ title }: { title: string }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} />
      <EmptyState title={en.states.restricted} />
    </div>
  );
}
