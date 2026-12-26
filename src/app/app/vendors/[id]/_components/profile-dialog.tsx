import { ActionDialog } from "@/components/shared/action-dialog";
import { vendorsText } from "@/lib/i18n/vendors";
import { currencies, dataTypes, systemAccess } from "@/lib/vendors/schema";
import type { Tables } from "@/types/database";

const t = vendorsText.vendors;
type Option = { id: string; name: string };

export function ProfileDialog({
  vendor,
  staff,
  departments,
}: {
  vendor: Tables<"vendors">;
  staff: Option[];
  departments: Option[];
}) {
  const options = (rows: Option[]) => rows.map((row) => ({ value: row.id, label: row.name }));
  return (
    <ActionDialog
      trigger={t.edit}
      title={t.edit}
      url={`/api/vendors/${vendor.id}`}
      method="PATCH"
      variant="outline"
      fields={[
        { name: "name", label: "Name", required: true, defaultValue: vendor.name },
        { name: "legal_name", label: "Legal name", defaultValue: vendor.legal_name },
        { name: "website", label: "Website", defaultValue: vendor.website },
        { name: "category", label: "Category", required: true, defaultValue: vendor.category },
        {
          name: "description",
          label: "Description",
          type: "textarea",
          defaultValue: vendor.description,
        },
        { name: "ownership", label: "Ownership", defaultValue: vendor.ownership },
        {
          name: "business_owner_id",
          label: "Business owner",
          type: "select",
          options: options(staff),
          defaultValue: vendor.business_owner_id,
        },
        {
          name: "department_id",
          label: "Department",
          type: "select",
          options: options(departments),
          defaultValue: vendor.department_id,
        },
        {
          name: "data_types",
          label: "Data handled",
          type: "multiselect",
          options: [...dataTypes],
          defaultValue: vendor.data_types,
        },
        {
          name: "system_access",
          label: "System access",
          type: "multiselect",
          options: [...systemAccess],
          defaultValue: vendor.system_access,
        },
        {
          name: "locations",
          label: "Locations",
          defaultValue: vendor.locations.join(", "),
          help: "Separate with commas.",
        },
        {
          name: "annual_value",
          label: "Annual value",
          type: "number",
          defaultValue: vendor.annual_value,
        },
        {
          name: "currency",
          label: "Currency",
          type: "select",
          required: true,
          options: currencies.map((c) => ({ value: c, label: c })),
          defaultValue: vendor.currency,
        },
        {
          name: "single_source",
          label: "Single source (no ready alternative)",
          type: "checkbox",
          defaultValue: vendor.single_source,
        },
        { name: "blockers", label: "Blockers", defaultValue: vendor.blockers },
        {
          name: "stage_due_date",
          label: "Stage due date",
          type: "date",
          defaultValue: vendor.stage_due_date,
        },
        {
          name: "next_review_date",
          label: "Next review date",
          type: "date",
          defaultValue: vendor.next_review_date,
        },
      ]}
    />
  );
}
