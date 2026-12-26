import type { Field } from "@/components/shared/action-dialog";
import { evidenceTypes } from "@/lib/questionnaires/upload";

type Existing = {
  section: string; text: string; type: string; options: string[]; weight: number; required: boolean;
  condition: unknown; evidence_type: string | null; mappings: { framework: string; control_ref: string }[];
};

export function questionFields(question?: Existing): Field[] {
  const condition = question?.condition as { key: string; equals: string } | null | undefined;
  const mapping = question?.mappings[0];
  return [
    { name: "section", label: "Section", required: true, defaultValue: question?.section ?? "General" },
    { name: "text", label: "Question", type: "textarea", required: true, defaultValue: question?.text },
    { name: "type", label: "Answer type", type: "select", required: true, defaultValue: question?.type ?? "yes_no", options: ["yes_no", "text", "choice", "number", "date"] },
    { name: "options", label: "Choices", defaultValue: question?.options.join(", "), help: "For choice questions, separated by commas." },
    { name: "weight", label: "Weight (1 to 10)", type: "number", defaultValue: question?.weight ?? 1 },
    { name: "required", label: "Required", type: "checkbox", defaultValue: question?.required ?? true },
    { name: "conditionKey", label: "Show only if question key", defaultValue: condition?.key },
    { name: "conditionEquals", label: "…was answered", defaultValue: condition?.equals },
    { name: "evidenceType", label: "Required evidence", type: "select", defaultValue: question?.evidence_type, options: [...evidenceTypes] },
    { name: "framework", label: "Framework", defaultValue: mapping?.framework, help: "A reviewer mapping, not a certification." },
    { name: "controlRef", label: "Control reference", defaultValue: mapping?.control_ref },
  ];
}
