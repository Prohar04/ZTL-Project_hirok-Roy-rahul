import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { can, type Role } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

const t = vendorsText.tasks;
export const metadata: Metadata = { title: t.title };

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const ctx = await getContext();
  if (!ctx) return null;
  const ws = ctx.workspace.id;
  const everything = (await searchParams).scope === "all" && ctx.role !== "requester";

  let taskQuery = ctx.db
    .from("tasks")
    .select("*")
    .eq("workspace_id", ws)
    .eq("status", "open")
    .order("due_date")
    .limit(200);
  if (!everything)
    taskQuery = taskQuery.or(
      `assignee_id.eq.${ctx.staff.id},and(assignee_id.is.null,assignee_role.eq.${ctx.role})`,
    );

  const [tasks, pending, staff, vendors] = await Promise.all([
    must(taskQuery),
    can(ctx.role, "approval.decide")
      ? must(
          ctx.db
            .from("approval_steps")
            .select("*, request:approval_requests!inner(*)")
            .eq("workspace_id", ws)
            .eq("status", "pending")
            .order("due_date"),
        )
      : [],
    must(
      ctx.db
        .from("staff")
        .select("id, name, role")
        .eq("workspace_id", ws)
        .eq("active", true)
        .order("name"),
    ),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).order("name")),
  ]);
  const approvals = pending.filter((step) =>
    step.delegated_to ? step.delegated_to === ctx.staff.id : step.role === ctx.role,
  );
  const names = new Map(staff.map((s) => [s.id, s.name]));
  const vendorNames = new Map(vendors.map((v) => [v.id, v.name]));
  const now = today(ctx.workspace.timezone);
  const people = (list: typeof staff) =>
    list.map((s) => ({ value: s.id, label: `${s.name} (${label(s.role)})` }));
  const due = (date: string | null) =>
    date ? (
      <>
        Due {formatDate(date)}{" "}
        {date < now ? <Badge variant="destructive">{vendorsText.onboarding.overdue}</Badge> : null}
      </>
    ) : null;

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.description}>
        <ActionDialog
          trigger={t.new}
          title={t.new}
          url="/api/tasks"
          fields={[
            { name: "title", label: "Title", required: true },
            { name: "description", label: "Description", type: "textarea" },
            {
              name: "vendor_id",
              label: "Vendor",
              type: "select",
              options: vendors.map((v) => ({ value: v.id, label: v.name })),
            },
            ...(ctx.role === "requester"
              ? []
              : [
                  {
                    name: "assignee_id",
                    label: "Assignee (you if empty)",
                    type: "select" as const,
                    options: people(staff),
                  },
                ]),
            {
              name: "priority",
              label: "Priority",
              type: "select",
              options: ["low", "medium", "high", "critical"],
            },
            { name: "due_date", label: "Due date", type: "date" },
          ]}
        />
      </PageHeader>

      {can(ctx.role, "approval.decide") ? (
        <Section title={t.approvals}>
          {approvals.length ? (
            <ul className="divide-y">
              {approvals.map((step) => {
                const request = step.request;
                const own = request.requested_by === ctx.staff.id;
                const url = `/api/approvals/${step.id}`;
                const eligible = staff.filter(
                  (s) =>
                    can(s.role as Role, "approval.decide") &&
                    s.id !== request.requested_by &&
                    s.id !== ctx.staff.id,
                );
                return (
                  <li
                    key={step.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium">{request.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {step.label} · raised by {names.get(request.requested_by) ?? "unknown"}
                        {request.amount === null
                          ? ""
                          : ` · ${formatMoney(Number(request.amount), ctx.workspace.base_currency)}`}{" "}
                        · {due(step.due_date)}
                      </p>
                      {request.conditions ? (
                        <p className="text-xs">Conditions so far: {request.conditions}</p>
                      ) : null}
                      {request.vendor_id ? (
                        <Link
                          href={`/app/vendors/${request.vendor_id}`}
                          className="text-xs underline underline-offset-4"
                        >
                          Review {vendorNames.get(request.vendor_id) ?? "vendor"}
                        </Link>
                      ) : null}
                      {own ? <p className="text-xs text-muted-foreground">{t.ownRequest}</p> : null}
                    </div>
                    {own ? null : (
                      <div className="flex flex-wrap gap-2">
                        <ActionDialog
                          trigger={t.approve}
                          title={`${t.approve}: ${request.title}`}
                          url={`${url}/decide`}
                          values={{ approve: true }}
                          submitLabel={t.approve}
                          success="Approved"
                          fields={[
                            { name: "comment", label: t.comment, type: "textarea" },
                            { name: "conditions", label: t.conditions, type: "textarea" },
                          ]}
                        />
                        <ActionDialog
                          trigger={t.reject}
                          title={`${t.reject}: ${request.title}`}
                          url={`${url}/decide`}
                          values={{ approve: false }}
                          variant="destructive"
                          submitLabel={t.reject}
                          success="Rejected"
                          fields={[
                            { name: "comment", label: "Reason", type: "textarea", required: true },
                          ]}
                        />
                        <ActionDialog
                          trigger={t.delegate}
                          title={`${t.delegate}: ${request.title}`}
                          url={`${url}/delegate`}
                          variant="outline"
                          submitLabel={t.delegate}
                          success="Delegated"
                          fields={[
                            {
                              name: "staff_id",
                              label: "Delegate to",
                              type: "select",
                              required: true,
                              options: people(eligible),
                            },
                            { name: "reason", label: "Reason", required: true },
                          ]}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title={t.noApprovals} />
          )}
        </Section>
      ) : null}

      <Section
        title={t.tasks}
        action={
          ctx.role === "requester" ? null : (
            <nav aria-label="Task scope" className="flex gap-3 text-sm">
              <Link
                href="/app/tasks"
                aria-current={everything ? undefined : "page"}
                className="underline-offset-4 aria-[current=page]:underline"
              >
                {t.mine}
              </Link>
              <Link
                href="/app/tasks?scope=all"
                aria-current={everything ? "page" : undefined}
                className="underline-offset-4 aria-[current=page]:underline"
              >
                {t.all}
              </Link>
            </nav>
          )
        }
      >
        {tasks.length ? (
          <ul className="divide-y">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{task.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {label(task.priority)} priority ·{" "}
                    {task.assignee_id
                      ? names.get(task.assignee_id)
                      : task.assignee_role
                        ? label(task.assignee_role)
                        : t.unassigned}
                    {task.vendor_id ? ` · ${vendorNames.get(task.vendor_id) ?? "vendor"}` : ""} ·{" "}
                    {due(task.due_date)}
                  </p>
                  {task.description ? <p className="text-xs">{task.description}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Only in-app paths: stored links are never followed off-site. */}
                  {(
                    task.link?.startsWith("/app")
                      ? task.link
                      : task.vendor_id
                        ? `/app/vendors/${task.vendor_id}`
                        : null
                  ) ? (
                    <Link
                      href={
                        task.link?.startsWith("/app") ? task.link : `/app/vendors/${task.vendor_id}`
                      }
                      className="underline underline-offset-4"
                    >
                      {t.open}
                    </Link>
                  ) : null}
                  {ctx.role === "requester" ? null : (
                    <ActionDialog
                      trigger={t.reassign}
                      title={`${t.reassign}: ${task.title}`}
                      url={`/api/tasks/${task.id}`}
                      method="PATCH"
                      variant="ghost"
                      fields={[
                        {
                          name: "assignee_id",
                          label: "Assignee",
                          type: "select",
                          required: true,
                          options: people(staff),
                        },
                      ]}
                    />
                  )}
                  <ActionButton
                    url={`/api/tasks/${task.id}`}
                    method="PATCH"
                    body={{ status: "done" }}
                    success="Task completed"
                  >
                    {t.done}
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t.noTasks} />
        )}
      </Section>
    </div>
  );
}
