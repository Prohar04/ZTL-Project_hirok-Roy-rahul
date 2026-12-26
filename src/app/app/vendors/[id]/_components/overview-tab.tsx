import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { Facts, Section } from "@/components/shared/section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { daysBetween, formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";
import { loadChecklist } from "@/lib/vendors/onboarding";
import { manualStatuses } from "@/lib/vendors/rules";

import { ProfileDialog } from "./profile-dialog";

const t = vendorsText.vendors;

export async function OverviewTab({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const ws = ctx.workspace.id;
  const requester = ctx.role === "requester";
  const [vendor, history, approvals, staff, departments] = await Promise.all([
    must(ctx.db.from("vendors").select("*").eq("workspace_id", ws).eq("id", vendorId).single()),
    must(
      ctx.db
        .from("vendor_status_history")
        .select("*")
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .order("created_at", { ascending: false }),
    ),
    must(
      ctx.db
        .from("approval_requests")
        .select("*, steps:approval_steps(*)")
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .order("created_at", { ascending: false }),
    ),
    must(ctx.db.from("staff").select("id, name, active").eq("workspace_id", ws).order("name")),
    must(ctx.db.from("departments").select("id, name").eq("workspace_id", ws).order("name")),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.name]));
  const onboarding = [
    "requested",
    "screening",
    "collecting_information",
    "in_assessment",
    "pending_approval",
  ].includes(vendor.status);
  const checklist = !requester && onboarding ? await loadChecklist(ctx, vendor) : null;
  const next = manualStatuses(vendor.status);
  const open = approvals.some(
    (a) => a.subject_type === "vendor_onboarding" && a.status === "pending",
  );
  const canSubmit =
    can(ctx.role, "vendor.transition") &&
    (["collecting_information", "in_assessment"].includes(vendor.status) ||
      (vendor.status === "pending_approval" && !open));
  const canSetup =
    can(ctx.role, "vendor.edit") &&
    ["requested", "screening", "collecting_information", "in_assessment"].includes(vendor.status);
  const age = daysBetween(vendor.stage_entered_at.slice(0, 10), today(ctx.workspace.timezone));

  return (
    <div className="space-y-6">
      {vendor.blockers && !requester ? (
        <Alert variant="destructive">
          <AlertTitle>Blocked</AlertTitle>
          <AlertDescription>{vendor.blockers}</AlertDescription>
        </Alert>
      ) : null}

      <Section
        title={t.stage}
        action={
          <>
            {canSetup ? (
              <ActionButton url={`/api/onboarding/${vendorId}/provision`}>
                {t.runSetup}
              </ActionButton>
            ) : null}
            {next.length && can(ctx.role, "vendor.transition") ? (
              <ActionDialog
                trigger={t.changeStatus}
                title={t.changeStatus}
                url={`/api/vendors/${vendorId}/status`}
                variant="outline"
                fields={[
                  {
                    name: "to",
                    label: "New status",
                    type: "select",
                    options: next,
                    required: true,
                  },
                  { name: "reason", label: "Reason", type: "textarea", required: true },
                ]}
              />
            ) : null}
          </>
        }
      >
        <Facts
          columns={3}
          items={[
            ["Status", <StatusBadge key="status" status={vendor.status} />],
            ["Days in stage", age],
            ["Stage due", vendor.stage_due_date ? formatDate(vendor.stage_due_date) : null],
            ["Business owner", names.get(vendor.business_owner_id ?? "")],
            ["Department", departments.find((d) => d.id === vendor.department_id)?.name],
            ["Next review", vendor.next_review_date ? formatDate(vendor.next_review_date) : null],
          ]}
        />
      </Section>

      {checklist ? (
        <Section
          title={t.checklist}
          description={t.checklistHint}
          action={
            canSubmit ? (
              <ActionDialog
                trigger={t.submit}
                title={t.submit}
                description={t.submitHint}
                url={`/api/onboarding/${vendorId}/submit`}
                submitLabel={t.submit}
                success="Submitted"
                fields={[{ name: "note", label: t.note, type: "textarea" }]}
              />
            ) : null
          }
        >
          {checklist.length ? (
            <ul className="divide-y text-sm">
              {checklist.map((item) => (
                <li key={item.type} className="flex items-center justify-between gap-2 py-2">
                  <span>{label(item.type)}</span>
                  <StatusBadge status={item.state === "received" ? "valid" : item.state} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t.noDocuments}</p>
          )}
        </Section>
      ) : null}

      <Section title={t.approvals}>
        {approvals.length ? (
          <ul className="space-y-4 text-sm">
            {approvals.map((request) => (
              <li key={request.id} className="space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {request.title} <StatusBadge status={request.status} />
                  {request.status === "pending" ? (
                    <Link href="/app/tasks" className="underline underline-offset-4">
                      {vendorsText.tasks.title}
                    </Link>
                  ) : null}
                </p>
                {request.conditions ? <p>Conditions: {request.conditions}</p> : null}
                <ol className="list-decimal pl-5 text-muted-foreground">
                  {[...request.steps]
                    .sort((a, b) => a.group_no - b.group_no)
                    .map((step) => (
                      <li key={step.id}>
                        {step.label} ({label(step.role)}): {label(step.status)}
                        {step.decided_by ? ` by ${names.get(step.decided_by) ?? "unknown"}` : ""}
                        {step.delegated_to
                          ? `, delegated to ${names.get(step.delegated_to) ?? "unknown"}`
                          : ""}
                        {step.comment ? ` — ${step.comment}` : ""}
                      </li>
                    ))}
                </ol>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t.noApprovals}</p>
        )}
      </Section>

      <Section
        title={t.profile}
        action={
          can(ctx.role, "vendor.edit") ? (
            <ProfileDialog
              vendor={vendor}
              staff={staff.filter((s) => s.active)}
              departments={departments}
            />
          ) : null
        }
      >
        <Facts
          columns={3}
          items={[
            ["Legal name", vendor.legal_name],
            ["Website", vendor.website],
            ["Ownership", vendor.ownership],
            ["Data handled", vendor.data_types.map(label).join(", ")],
            ["System access", vendor.system_access.map(label).join(", ")],
            ["Locations", vendor.locations.join(", ")],
            ...(requester
              ? []
              : ([
                  [
                    "Annual value",
                    vendor.annual_value === null
                      ? null
                      : formatMoney(vendor.annual_value, vendor.currency),
                  ],
                  ["Single source", vendor.single_source ? "Yes" : "No"],
                  ["Inherent score", vendor.inherent_score],
                ] as [string, React.ReactNode][])),
          ]}
        />
      </Section>

      <Section title={t.history}>
        {history.length ? (
          <ol className="divide-y text-sm">
            {history.map((entry) => (
              <li key={entry.id} className="py-2">
                <span className="font-medium">{label(entry.to_status)}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {formatDate(entry.created_at, ctx.workspace.timezone)}
                  {entry.changed_by ? ` · ${names.get(entry.changed_by) ?? "unknown"}` : ""}
                </span>
                {entry.reason && !requester ? <p>{entry.reason}</p> : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">{t.none}</p>
        )}
      </Section>
    </div>
  );
}
