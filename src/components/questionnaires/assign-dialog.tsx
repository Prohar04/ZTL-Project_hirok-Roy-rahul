import { ActionDialog } from "@/components/shared/action-dialog";

/** Sends a published questionnaire to a vendor. Pass `vendorId` to fix the vendor. */
export function AssignDialog({ vendorId, vendors, templates }: {
  vendorId?: string; vendors?: { id: string; name: string }[]; templates: { id: string; name: string }[];
}) {
  return (
    <ActionDialog
      trigger="Send questionnaire"
      title="Send questionnaire"
      description="Evidence already on file is used to propose answers, which you review before they count."
      url="/api/questionnaires/assignments"
      values={vendorId ? { vendorId } : undefined}
      success="Questionnaire assigned"
      fields={[
        ...(vendorId ? [] : [{ name: "vendorId", label: "Vendor", type: "select" as const, required: true, options: (vendors ?? []).map((v) => ({ value: v.id, label: v.name })) }]),
        { name: "templateId", label: "Template", type: "select", options: templates.map((t) => ({ value: t.id, label: t.name })), help: "Left empty, the security questionnaire is used." },
        { name: "dueInDays", label: "Due in (days)", type: "number", defaultValue: 14 },
      ]}
    />
  );
}
