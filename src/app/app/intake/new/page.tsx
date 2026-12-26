import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";
import { currencies } from "@/lib/vendors/schema";

import { IntakeForm } from "./_components/intake-form";

const t = vendorsText.intake;
export const metadata: Metadata = { title: t.newTitle };

export default async function NewIntakePage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const base = currencies.find((c) => c === ctx.workspace.base_currency) ?? "USD";
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t.newTitle} description={t.newDescription} />
      <IntakeForm currency={base} />
    </div>
  );
}
