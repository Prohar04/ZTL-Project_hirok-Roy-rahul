import type { ReactNode } from "react";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

const t = vendorsText.vendors;
type Item = { id: string; title: string; detail: ReactNode };

export async function DetailsTab({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const ws = ctx.workspace.id;
  const [contacts, services, identifiers, related] = await Promise.all([
    must(
      ctx.db
        .from("vendor_contacts")
        .select("*")
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .order("name"),
    ),
    must(
      ctx.db
        .from("vendor_services")
        .select("*")
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .order("name"),
    ),
    must(
      ctx.db
        .from("vendor_identifiers")
        .select("*")
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .order("type"),
    ),
    must(
      ctx.db
        .from("vendor_relationships")
        .select("*")
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .order("related_name"),
    ),
  ]);
  const editable = can(ctx.role, "vendor.edit");
  const url = `/api/vendors/${vendorId}/records`;
  const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(" · ");

  const sections: { kind: string; title: string; empty: string; fields: Field[]; items: Item[] }[] =
    [
      {
        kind: "contact",
        title: t.contacts,
        empty: t.noContacts,
        fields: [
          { name: "name", label: "Name", required: true },
          {
            name: "email",
            label: "Email",
            type: "email",
            required: true,
            help: "Use a reserved example domain. No real email is ever sent.",
          },
          { name: "phone", label: "Phone" },
          { name: "title", label: "Job title" },
          { name: "is_primary", label: "Primary contact", type: "checkbox" },
          { name: "consent", label: t.consent, type: "checkbox" },
          { name: "consent_basis", label: t.consentBasis },
        ],
        items: contacts.map((c) => ({
          id: c.id,
          title: `${c.name}${c.is_primary ? " (primary)" : ""}`,
          detail: join(
            c.email,
            c.phone,
            c.title,
            c.consent_recorded_at
              ? `Consent ${formatDate(c.consent_recorded_at.slice(0, 10))}: ${c.consent_basis}`
              : t.noConsent,
          ),
        })),
      },
      {
        kind: "service",
        title: t.services,
        empty: t.none,
        fields: [
          { name: "name", label: "Service", required: true },
          { name: "description", label: "Description", type: "textarea" },
          {
            name: "criticality",
            label: "Criticality",
            type: "select",
            options: ["critical", "high", "medium", "low"],
          },
        ],
        items: services.map((s) => ({
          id: s.id,
          title: s.name,
          detail: join(s.criticality && `${label(s.criticality)} criticality`, s.description),
        })),
      },
      {
        kind: "identifier",
        title: t.identifiers,
        empty: t.none,
        fields: [
          {
            name: "type",
            label: "Type",
            type: "select",
            required: true,
            options: [
              "registration_number",
              "tax_id",
              "domain",
              { value: "duns", label: "DUNS" },
              { value: "lei", label: "LEI" },
            ],
          },
          { name: "value", label: "Value", required: true },
        ],
        items: identifiers.map((i) => ({ id: i.id, title: i.value, detail: label(i.type) })),
      },
      {
        kind: "relationship",
        title: t.subprocessors,
        empty: t.none,
        fields: [
          { name: "related_name", label: "Company", required: true },
          {
            name: "relationship",
            label: "Relationship",
            type: "select",
            required: true,
            options: ["subprocessor", "fourth_party", "parent", "reseller"],
          },
          { name: "service", label: "Service" },
          { name: "location", label: "Location" },
        ],
        items: related.map((r) => ({
          id: r.id,
          title: r.related_name,
          detail: join(label(r.relationship), r.service, r.location),
        })),
      },
    ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {sections.map((section) => (
        <Section
          key={section.kind}
          title={section.title}
          action={
            editable ? (
              <ActionDialog
                trigger={t.add}
                title={`${t.add}: ${section.title}`}
                url={url}
                values={{ kind: section.kind }}
                fields={section.fields}
                variant="outline"
              />
            ) : null
          }
        >
          {section.items.length ? (
            <ul className="divide-y text-sm">
              {section.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-2 py-2">
                  <div className="min-w-0 break-words">
                    <p className="font-medium">{item.title}</p>
                    <p className="text-muted-foreground">{item.detail}</p>
                  </div>
                  {editable ? (
                    <ActionButton
                      url={`${url}?kind=${section.kind}&record=${item.id}`}
                      method="DELETE"
                      variant="ghost"
                      confirm={`${t.remove} ${item.title}?`}
                    >
                      {t.remove}
                    </ActionButton>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{section.empty}</p>
          )}
        </Section>
      ))}
    </div>
  );
}
