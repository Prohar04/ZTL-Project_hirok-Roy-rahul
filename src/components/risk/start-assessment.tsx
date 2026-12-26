import { ActionDialog } from "@/components/shared/action-dialog";

/** Pass `vendorId` on a vendor page; pass `vendors` to let the person choose one. */
export function StartAssessment({ vendorId, vendors }: { vendorId?: string; vendors?: { id: string; name: string }[] }) {
  return (
    <ActionDialog
      trigger="Start assessment" title="Start a risk assessment" url="/api/assessments" values={vendorId ? { vendorId } : undefined}
      description="An unfinished assessment with the same trigger is reopened instead of duplicated."
      variant="default"
      fields={[
        ...(vendors ? [{ name: "vendorId", label: "Vendor", type: "select" as const, required: true, options: vendors.map((v) => ({ value: v.id, label: v.name })) }] : []),
        { name: "title", label: "Title", required: true },
        { name: "trigger", label: "Trigger", type: "select", required: true, defaultValue: "manual", options: ["manual", "onboarding", "schedule", "renewal", "material_change"] },
        { name: "dueInDays", label: "Due in days", type: "number", defaultValue: 14 },
      ]}
    />
  );
}
