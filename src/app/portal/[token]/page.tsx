import type { Metadata } from "next";

import { PortalAssignment } from "@/components/portal/portal-assignment";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/section";
import { ApiError } from "@/lib/api/error";
import { formatDate } from "@/lib/domain/dates";
import { q } from "@/lib/i18n/questionnaires";
import { portalView, type PortalData } from "@/lib/questionnaires/portal";

export const metadata: Metadata = { title: "Vendor portal", robots: { index: false, follow: false } };

export default async function PortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let data: PortalData;
  try {
    data = await portalView(token);
  } catch (error) {
    // Only messages our SQL wrote for people reach the page; anything else goes to the error boundary.
    if (!(error instanceof ApiError)) throw error;
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="sr-only">{q.portal.invalidTitle}</h1>
        <EmptyState title={q.portal.invalidTitle} description={error.status === 429 ? error.message : q.portal.invalid} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <PageHeader eyebrow={`Link valid until ${formatDate(data.expires_at)}`} title={q.portal.heading} description={q.portal.intro(data.buyer, data.vendor)} />
      {data.assignments.length
        ? data.assignments.map((assignment) => <PortalAssignment key={assignment.id} token={token} assignment={assignment} />)
        : <EmptyState title={q.portal.nothing} />}
    </main>
  );
}
