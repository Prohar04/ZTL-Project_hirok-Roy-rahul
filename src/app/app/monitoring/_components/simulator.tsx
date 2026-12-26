import { ActionDialog } from "@/components/shared/action-dialog";
import { SimulatedBadge } from "@/components/shared/badges";
import { Section } from "@/components/shared/section";
import { risk } from "@/lib/i18n/risk";
import { eventTypes, scenarios } from "@/lib/monitoring/scenarios";
import { severities } from "@/lib/risk/pure";

export function Simulator({ vendors }: { vendors: { id: string; name: string }[] }) {
  return (
    <Section title={risk.monitoring.simulator} description={risk.monitoring.simulatorHint} action={<SimulatedBadge />}>
      <div className="flex flex-wrap gap-2">
        {scenarios.map((scenario) => (
          <ActionDialog
            key={scenario.id} trigger={scenario.label} variant="outline" title={`Simulate: ${scenario.label}`} url="/api/monitoring/simulate" submitLabel="Send event"
            description="Edit anything before sending."
            fields={[
              { name: "vendorId", label: "Vendor", type: "select", required: true, options: vendors.map((v) => ({ value: v.id, label: v.name })) },
              { name: "type", label: "Type", type: "select", required: true, options: [...eventTypes], defaultValue: scenario.type },
              { name: "severity", label: "Severity", type: "select", required: true, options: [...severities], defaultValue: scenario.severity },
              { name: "title", label: "Title", required: true, defaultValue: scenario.title },
              { name: "detail", label: "Detail", type: "textarea", defaultValue: scenario.detail },
              { name: "reportedName", label: "Name as the feed reports it", help: "Leave blank for an exact match. A different name shows how a doubtful match waits for a person." },
              { name: "eventId", label: "Provider event ID", help: "Leave blank for a new event. Reusing an ID is treated as a duplicate." },
            ]}
          />
        ))}
      </div>
    </Section>
  );
}
