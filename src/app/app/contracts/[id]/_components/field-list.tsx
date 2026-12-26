import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { AiBadge, StatusBadge } from "@/components/shared/badges";
import { contractFieldKeys } from "@/lib/seed/contract-keys";
import type { Tables } from "@/types/database";

import { fieldValue } from "./field-value";

type Props = { contractId: string; versionId: string; currency: string; fields: Tables<"contract_fields">[]; manage: boolean; staffNames: Map<string, string> };

export function FieldList({ contractId, versionId, currency, fields, manage, staffNames }: Props) {
  const url = `/api/contracts/${contractId}`;
  const order = (key: string) => (contractFieldKeys as string[]).indexOf(key);
  return (
    <ul className="max-h-[75vh] divide-y overflow-y-auto rounded-lg border">
      {[...fields].sort((a, b) => order(a.key) - order(b.key)).map((field) => (
        <li key={field.id} className="space-y-1.5 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{field.label}</h3>
            <StatusBadge status={field.status} />
            {field.status === "unverified" ? <AiBadge provider={field.extracted_by} /> : null}
            {field.confidence !== null && field.status === "unverified" ? <span className="text-muted-foreground text-xs">{Math.round(Number(field.confidence) * 100)}% confidence</span> : null}
          </div>
          <p className="break-words">{fieldValue(field.key, field.value, currency)}</p>
          {field.quote ? (
            <blockquote className="text-muted-foreground border-l-2 pl-2 text-xs">
              <span className="line-clamp-3">{field.quote}</span>
              <Link href={`?v=${versionId}&field=${field.id}#cite`} className="underline underline-offset-4">Page {field.page}: show in document</Link>
            </blockquote>
          ) : null}
          {field.verified_by ? <p className="text-muted-foreground text-xs">Checked by {staffNames.get(field.verified_by) ?? "a colleague"}</p> : null}
          {manage ? (
            <div className="flex flex-wrap gap-2">
              {field.status === "unverified" ? <ActionButton url={url} method="PATCH" body={{ action: "field", fieldId: field.id, confirm: true }} success="Confirmed">Confirm</ActionButton> : null}
              <ActionDialog
                trigger="Correct" title={`Correct ${field.label}`} url={url} method="PATCH" variant="ghost" values={{ action: "field", fieldId: field.id }}
                fields={[
                  { name: "value", label: "Value", defaultValue: field.value, help: "Leave empty to record it as not found. Dates are YYYY-MM-DD; renewal is yes or no." },
                  { name: "page", label: "Page of the supporting quote", type: "number" },
                  { name: "quote", label: "Supporting quote", type: "textarea", help: "Optional. It must appear on that page." },
                ]}
              />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
