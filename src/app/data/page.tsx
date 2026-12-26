import type { Metadata } from "next";

import { AreaErd } from "@/components/docs/area-erd";
import { DocPage } from "@/components/docs/doc-page";
import { FactTable } from "@/components/docs/fact-table";
import { Unverified } from "@/components/docs/unverified";
import { classes, isPersonalColumn, sensitivityOf } from "@/lib/content/classification";
import { loadSchema, type Table } from "@/lib/content/schema";
import { transitions } from "@/lib/domain/vendor-status";

export const metadata: Metadata = { title: "Data model" };
// Read from supabase/migrations when the site is built.
export const dynamic = "force-static";

const words = (value: string) => value.replaceAll("_", " ");
const classOf = (table: Table) => {
  const level = sensitivityOf.get(table.name);
  return level ? classes[level].label : "Unclassified";
};

export default function DataPage() {
  const { files, tables } = loadSchema();
  const areas = [...Map.groupBy(tables, (t) => t.area)];

  return (
    <DocPage
      title="Data model"
      lead={
        <p>
          {tables.length} tables. The diagrams and the dictionary are generated from{" "}
          <code>{files.join(", ")}</code> at build time, so they describe the schema that ships.
        </p>
      }
      sections={[
        {
          id: "ownership",
          title: "Ownership",
          body: (
            <>
              <p>
                Every business record belongs to one workspace through <code>workspace_id</code>,
                and every workspace belongs to one anonymous user. References between records
                include the workspace id, so a record cannot point at another tenant&apos;s data.
                Files sit in one private bucket under a folder named after the workspace.
              </p>
              <FactTable
                caption="Tables by domain"
                head={["Domain", "Tables"]}
                rows={areas.map(([area, list]) => [area, list.map((t) => t.name).join(", ")])}
              />
              <p>
                Read access is decided by the acting staff member&apos;s role. Writes additionally
                need a key that only the server holds; see the security page.
              </p>
            </>
          ),
        },
        {
          id: "classification",
          title: "Sensitive data",
          body: (
            <>
              <FactTable
                caption="Sensitivity classes"
                head={["Class", "Handling", "Tables"]}
                rows={Object.entries(classes).map(([level, info]) => [
                  info.label,
                  info.handling,
                  tables
                    .filter((t) => sensitivityOf.get(t.name) === level)
                    .map((t) => t.name)
                    .join(", "),
                ])}
              />
              <p>
                Audit events copy the before and after values of changed records, so they can hold
                personal data too. Page text, token hashes and embeddings are left out of those
                copies.
              </p>
            </>
          ),
        },
        {
          id: "retention",
          title: "Retention",
          body: (
            <FactTable
              caption="What is kept and when it goes"
              head={["Data", "Kept until"]}
              rows={[
                [
                  "An anonymous visitor's workspaces and files",
                  "30 days without a visit. A job that runs daily at 03:00 UTC deletes the user, their workspaces and their files. It needs the server's Supabase secret key; without it the purge is skipped.",
                ],
                [
                  "Workspaces replaced by a demo reset",
                  "Archived at once, then deleted by the daily job when more than a day old.",
                ],
                [
                  "Everything, on request",
                  <span key="delete">
                    Delete my data, offered in workspace Settings, removes the workspaces, files and
                    anonymous user immediately.
                    <Unverified />
                  </span>,
                ],
                [
                  "Rate limit counters, which include an IP address for new workspaces",
                  "Two days, removed by the daily job.",
                ],
                [
                  "One-time upload permissions",
                  "Usable for ten minutes, then removed by the daily job.",
                ],
                [
                  "Daily AI spend totals",
                  "Kept. They hold a date and an amount, no personal data.",
                ],
                [
                  "Retention dates on knowledge documents and AI memory",
                  "Stored on the record. The database purge does not delete on these dates.",
                ],
              ]}
            />
          ),
        },
        {
          id: "lifecycle",
          title: "Lifecycle",
          body: (
            <>
              <p>
                A vendor moves only along these paths. Approval statuses are set by an approval
                decision, not by a button. Audit events and risk score history are append-only for
                as long as the workspace exists.
              </p>
              <FactTable
                caption="Allowed vendor status changes"
                head={["From", "May become"]}
                rows={Object.entries(transitions).map(([from, to]) => [
                  words(from),
                  to.map(words).join(", ") || "Nothing: final",
                ])}
              />
            </>
          ),
        },
        {
          id: "diagrams",
          title: "Entity relationships",
          body: (
            <>
              <p>
                Each diagram shows the foreign keys of one domain: its tables on the left, what they
                point to on the right. The link to the workspace is not drawn.
              </p>
              {areas.map(([area, list]) =>
                list.some((t) =>
                  t.columns.some((c) => c.references && c.name !== "workspace_id"),
                ) ? (
                  <div key={area}>
                    <h3 className="mb-2">{area}</h3>
                    <AreaErd area={area} tables={list} />
                  </div>
                ) : null,
              )}
            </>
          ),
        },
        {
          id: "dictionary",
          title: "Data dictionary",
          body: (
            <>
              <p>Open a table for its columns. A marked column holds personal data.</p>
              {areas.map(([area, list]) => (
                <div key={area} className="space-y-1">
                  <h3 className="pt-3">{area}</h3>
                  {list.map((table) => (
                    <details key={table.name} className="border-b">
                      <summary className="cursor-pointer py-1.5">
                        <code>{table.name}</code>
                        <span className="ml-2 text-sm text-muted-foreground">
                          {classOf(table)}, read by {table.read}
                        </span>
                      </summary>
                      <FactTable
                        caption={`Columns of ${table.name}`}
                        head={["Column", "Type", "Required", "References"]}
                        rows={table.columns.map((column) => [
                          <span key="name">
                            <code>{column.name}</code>
                            {isPersonalColumn(table.name, column.name) && (
                              <span className="ml-1 text-xs text-risk-high">personal</span>
                            )}
                          </span>,
                          column.type,
                          column.required ? "Yes" : "No",
                          column.references ?? "",
                        ])}
                      />
                    </details>
                  ))}
                </div>
              ))}
            </>
          ),
        },
      ]}
    />
  );
}
