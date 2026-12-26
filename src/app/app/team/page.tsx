import type { Metadata } from "next";

import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Facts, Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { can, roles } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

const t = vendorsText.team;
export const metadata: Metadata = { title: t.title };

export default async function TeamPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const [staff, departments] = await Promise.all([
    must(ctx.db.from("staff").select("*").eq("workspace_id", ctx.workspace.id).order("name")),
    must(
      ctx.db
        .from("departments")
        .select("id, name")
        .eq("workspace_id", ctx.workspace.id)
        .order("name"),
    ),
  ]);
  const manage = can(ctx.role, "team.manage");

  const fields = (person?: (typeof staff)[number]): Field[] => [
    { name: "name", label: "Name", required: true, defaultValue: person?.name },
    {
      name: "email",
      label: "Email",
      type: "email",
      required: true,
      defaultValue: person?.email,
      help: "Use a reserved example domain. Nothing is ever sent.",
    },
    { name: "title", label: "Job title", defaultValue: person?.title },
    {
      name: "role",
      label: "Role",
      type: "select",
      required: true,
      options: [...roles],
      defaultValue: person?.role,
    },
    {
      name: "department_id",
      label: "Department",
      type: "select",
      options: departments.map((d) => ({ value: d.id, label: d.name })),
      defaultValue: person?.department_id,
    },
    ...(person
      ? [
          {
            name: "active",
            label: "Active",
            type: "checkbox" as const,
            defaultValue: person.active,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.description}>
        {manage ? (
          <ActionDialog trigger={t.add} title={t.add} url="/api/team" fields={fields()} />
        ) : null}
      </PageHeader>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {["Name", "Role", "Department", "Email", "Status"].map((heading) => (
                <TableHead key={heading}>{heading}</TableHead>
              ))}
              {manage ? (
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((person) => (
              <TableRow key={person.id}>
                <TableCell className="font-medium">
                  {person.name}
                  {person.id === ctx.staff.id ? " (you)" : ""}
                  {person.title ? (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {person.title}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>{label(person.role)}</TableCell>
                <TableCell>
                  {departments.find((d) => d.id === person.department_id)?.name ?? "—"}
                </TableCell>
                <TableCell>{person.email}</TableCell>
                <TableCell>
                  <Badge variant={person.active ? "secondary" : "outline"}>
                    {person.active ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
                {manage ? (
                  <TableCell>
                    <ActionDialog
                      trigger={t.edit}
                      title={`${t.edit}: ${person.name}`}
                      url={`/api/team/${person.id}`}
                      method="PATCH"
                      variant="ghost"
                      fields={fields(person)}
                    />
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Section title={t.roles}>
        <Facts items={roles.map((role) => [label(role), t.roleHelp[role]])} />
      </Section>
    </div>
  );
}
