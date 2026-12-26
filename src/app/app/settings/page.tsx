import type { Metadata } from "next";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";
import { currencies } from "@/lib/vendors/schema";
import { industries, type PolicyInput } from "@/lib/vendors/settings-schema";

import { PolicyEditor } from "./_components/policy-editor";

const t = vendorsText.settings;
export const metadata: Metadata = { title: t.title };

export default async function SettingsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const { workspace } = ctx;
  const [profiles, departments, policies] = await Promise.all([
    must(
      ctx.db.from("organization_profiles").select("*").eq("workspace_id", workspace.id).limit(1),
    ),
    must(ctx.db.from("departments").select("*").eq("workspace_id", workspace.id).order("name")),
    must(
      ctx.db
        .from("approval_policies")
        .select("*")
        .eq("workspace_id", workspace.id)
        .order("subject_type"),
    ),
  ]);
  const profile = profiles[0];
  const configure = can(ctx.role, "workspace.configure");

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.description} />
      {workspace.setup_completed ? null : (
        <Alert>
          <AlertTitle>{t.setup}</AlertTitle>
          <AlertDescription>{t.setupHint}</AlertDescription>
        </Alert>
      )}
      {configure ? null : <p className="text-sm text-muted-foreground">{t.ownerOnly}</p>}

      <Section
        title={t.workspace}
        action={
          configure ? (
            <ActionDialog
              trigger={t.save.replace("Save", "Edit")}
              title={t.workspace}
              url="/api/settings/workspace"
              method="PATCH"
              submitLabel={t.save}
              fields={[
                {
                  name: "name",
                  label: "Workspace name",
                  required: true,
                  defaultValue: workspace.name,
                },
                {
                  name: "legal_name",
                  label: "Legal name",
                  required: true,
                  defaultValue: profile?.legal_name ?? workspace.name,
                },
                { name: "website", label: "Website", defaultValue: profile?.website },
                {
                  name: "description",
                  label: "Description",
                  type: "textarea",
                  defaultValue: profile?.description,
                },
                {
                  name: "regions",
                  label: "Operating regions",
                  defaultValue: profile?.regions.join(", "),
                  help: "Separate with commas.",
                },
                {
                  name: "industry",
                  label: "Industry",
                  type: "select",
                  required: true,
                  options: [...industries],
                  defaultValue: workspace.industry,
                  help: "Changing it applies that industry's risk weights and document requirements.",
                },
                {
                  name: "base_currency",
                  label: "Base currency",
                  type: "select",
                  required: true,
                  options: currencies.map((c) => ({ value: c, label: c })),
                  defaultValue: workspace.base_currency,
                },
                {
                  name: "timezone",
                  label: "Timezone",
                  type: "select",
                  required: true,
                  options: ["UTC", ...Intl.supportedValuesOf("timeZone")].map((z) => ({
                    value: z,
                    label: z,
                  })),
                  defaultValue: workspace.timezone,
                },
                {
                  name: "risk_appetite",
                  label: "Risk appetite",
                  type: "select",
                  required: true,
                  options: ["cautious", "balanced", "open"],
                  defaultValue: workspace.risk_appetite,
                  help: t.appetiteHint,
                },
                {
                  name: "alert_days",
                  label: "Renewal alert days",
                  required: true,
                  defaultValue: workspace.alert_days.join(", "),
                },
              ]}
            />
          ) : null
        }
      >
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          {[
            ["Workspace", workspace.name],
            ["Legal name", profile?.legal_name],
            ["Industry", label(workspace.industry)],
            ["Base currency", workspace.base_currency],
            ["Timezone", workspace.timezone],
            ["Risk appetite", label(workspace.risk_appetite)],
            ["Renewal alerts (days before)", workspace.alert_days.join(", ")],
            ["Website", profile?.website],
            ["Regions", profile?.regions.join(", ")],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-xs text-muted-foreground">{term}</dt>
              <dd className="break-words">{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        title={t.policies}
        description={t.policiesHint}
        action={configure ? <PolicyEditor trigger={t.addPolicy} /> : null}
      >
        <ul className="divide-y text-sm">
          {policies.map((policy) => (
            <li key={policy.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="font-medium">
                  {policy.name}
                  {policy.active ? "" : " (inactive)"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {label(policy.subject_type)}
                  {policy.tiers.length
                    ? ` · ${policy.tiers.map(label).join(", ")} tier`
                    : " · any tier"}
                  {policy.min_amount === null
                    ? ""
                    : ` · from ${formatMoney(Number(policy.min_amount), workspace.base_currency)}`}
                  {policy.sensitive_data_only ? " · sensitive data only" : ""}
                </p>
                <p className="text-xs">
                  {(policy.steps as PolicyInput["steps"])
                    .map((s) => `${s.group}. ${s.label} (${label(s.role)}, ${s.due_days}d)`)
                    .join(" → ")}
                </p>
              </div>
              {configure ? (
                <PolicyEditor trigger={t.editPolicy} policy={policy as unknown as PolicyInput} />
              ) : null}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title={t.departments}
        action={
          configure ? (
            <ActionDialog
              trigger={t.addDepartment}
              title={t.addDepartment}
              url="/api/settings/departments"
              variant="outline"
              fields={[
                { name: "name", label: "Name", required: true },
                { name: "cost_center", label: "Cost centre" },
              ]}
            />
          ) : null
        }
      >
        <ul className="divide-y text-sm">
          {departments.map((department) => (
            <li key={department.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {department.name}
                <span className="text-muted-foreground"> {department.cost_center}</span>
              </span>
              {configure ? (
                <ActionButton
                  url={`/api/settings/departments?id=${department.id}`}
                  method="DELETE"
                  variant="ghost"
                  confirm={`Remove ${department.name}?`}
                >
                  {vendorsText.vendors.remove}
                </ActionButton>
              ) : null}
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t.data} description={t.dataHint}>
        <div className="flex flex-wrap gap-2">
          {can(ctx.role, "data.export") ? (
            <Button asChild variant="outline" size="sm">
              <a href="/api/settings/export" download>
                {t.export}
              </a>
            </Button>
          ) : null}
          <ActionButton url="/api/workspace/reset" confirm={t.resetConfirm}>
            {t.reset}
          </ActionButton>
          {can(ctx.role, "data.export") ? (
            <ActionDialog
              trigger={t.delete}
              title={t.delete}
              description={t.deleteHint}
              url="/api/settings/delete"
              variant="destructive"
              submitLabel={t.delete}
              success="Deleted"
              fields={[{ name: "confirm", label: "Type DELETE to confirm", required: true }]}
            />
          ) : null}
        </div>
      </Section>
    </div>
  );
}
