import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/badges";
import { EmptyState, Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { q } from "@/lib/i18n/questionnaires";
import { label } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

import { AssignDialog } from "./assign-dialog";
import { EvidenceUpload } from "./evidence-upload";
import { PortalLinks } from "./portal-links";

/** Shown on the vendor page. */
export async function VendorQuestionnairesPanel({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx || ctx.role === "requester") return null;
  const ws = ctx.workspace.id;
  const [assignments, evidence, links, templates] = await Promise.all([
    must(ctx.db.from("questionnaire_assignments").select("id, title, status, due_date").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at", { ascending: false })),
    must(ctx.db.from("evidence_documents").select("id, title, type, status, expires_at").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at", { ascending: false })),
    must(ctx.db.from("portal_links").select("id, label, expires_at, revoked_at, last_used_at").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at", { ascending: false }).limit(10)),
    must(ctx.db.from("questionnaire_templates").select("id, name").eq("workspace_id", ws).order("name")),
  ]);
  const manage = can(ctx.role, "questionnaire.manage");

  return (
    <div className="space-y-4">
      <Section title={q.title} action={manage ? <AssignDialog vendorId={vendorId} templates={templates} /> : null}>
        {assignments.length ? (
          <ul className="divide-y rounded-lg border text-sm">
            {assignments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <Link href={`/app/questionnaires/${a.id}`} className="font-medium underline-offset-4 hover:underline">{a.title}</Link>
                <span className="flex items-center gap-2">
                  <span className="text-muted-foreground text-xs">Due {formatDate(a.due_date)}</span>
                  <StatusBadge status={a.status} />
                  {manage && !["submitted", "accepted"].includes(a.status) ? (
                    <ActionButton url={`/api/questionnaires/assignments/${a.id}`} body={{ action: "remind" }} variant="ghost">Remind</ActionButton>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : <EmptyState title={q.noAssignments} />}
      </Section>
      <Section title="Evidence" action={can(ctx.role, "evidence.manage") ? <EvidenceUpload vendors={[]} vendorId={vendorId} /> : null}>
        {evidence.length ? (
          <ul className="divide-y rounded-lg border text-sm">
            {evidence.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <Link href={`/app/evidence/${e.id}`} className="font-medium underline-offset-4 hover:underline">{e.title}</Link>
                <span className="flex items-center gap-2">
                  <span className="text-muted-foreground text-xs">{label(e.type)}{e.expires_at ? ` · expires ${formatDate(e.expires_at)}` : ""}</span>
                  <StatusBadge status={e.status} />
                </span>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No evidence on file" />}
      </Section>
      <Section title="Vendor portal" description="The vendor answers and uploads through a private link, without an account.">
        <PortalLinks vendorId={vendorId} links={links} canManage={can(ctx.role, "portal.manage")} />
      </Section>
    </div>
  );
}
