import type { Metadata } from "next";

import { DocPage } from "@/components/docs/doc-page";
import { FactTable } from "@/components/docs/fact-table";
import { Unverified } from "@/components/docs/unverified";
import { lastRun, loadTests } from "@/lib/content/test-evidence";
import { permissions, roles } from "@/lib/auth/permissions";
import { FORMULA_VERSION } from "@/lib/domain/scoring";
import { label } from "@/lib/i18n/en";

export const metadata: Metadata = { title: "Audit and scoring" };
// Test names are read from the tests folder when the site is built.
export const dynamic = "force-static";

export default function AuditPage() {
  const tests = loadTests();

  return (
    <DocPage
      title="Audit and scoring"
      lead={
        <p>
          How a decision can be reconstructed afterwards: who acted, on what evidence, under which
          policy and with which version of the score.
        </p>
      }
      sections={[
        {
          id: "ai",
          title: "AI traceability",
          body: (
            <ul>
              <li>
                Every model or rules call is logged with agent, provider, model, prompt version,
                input, output, tokens, cost, error and who asked.
              </li>
              <li>Rule-based results are labelled as such and never presented as model output.</li>
              <li>
                Actions an agent takes are logged with their autonomy level, idempotency key and any
                human approval.
                <Unverified />
              </li>
              <li>A proposed factor value does not affect a score until it is accepted.</li>
            </ul>
          ),
        },
        {
          id: "approvals",
          title: "Approval history",
          body: (
            <ul>
              <li>
                A request keeps a snapshot of the policy that routed it, so later policy changes do
                not rewrite history.
              </li>
              <li>Each step records its role, decider, comment and time.</li>
              <li>
                Nobody decides their own request. A second pending request for the same subject
                returns the first.
              </li>
              <li>The decision and its effect on the record apply in one transaction.</li>
              <li>
                A trigger writes an audit event with before and after values for changes to business
                records. Visitors cannot edit or delete events.
              </li>
              <li>
                Audit events are removed only with the whole workspace, when it is purged or you
                delete your data. Seeded history is inserted as demo data.
              </li>
            </ul>
          ),
        },
        {
          id: "permissions",
          title: "Permission checks",
          body: (
            <>
              <p>
                Server code checks this table before a write. It is rendered from the same object
                the server uses.
              </p>
              <FactTable
                caption="Roles allowed for each action"
                head={["Action", "Roles"]}
                rows={Object.entries(permissions).map(([action, allowed]) => [
                  <code key={action}>{action}</code>,
                  allowed.length === roles.length
                    ? "Everyone"
                    : allowed.map((r) => label(r)).join(", "),
                ])}
              />
            </>
          ),
        },
        {
          id: "scoring",
          title: "Scoring method",
          body: (
            <>
              <p>
                Formula <code>{FORMULA_VERSION}</code>, in <code>src/lib/domain/scoring.ts</code>.
                Scores run from 0 to 100 and higher means riskier.
              </p>
              <ol>
                <li>
                  For each factor of the active risk model, take the most recently observed accepted
                  value.
                </li>
                <li>
                  If there is none it is unknown; if it expired before today it is expired. Either
                  way use the larger of the factor&apos;s unknown value (75 by default) and the last
                  value.
                </li>
                <li>
                  <code>weighted = round(sum(value × weight) / sum(weight))</code>, or 75 if the
                  model has no factors.
                </li>
                <li>
                  The floor is 90 with a confirmed sanctions match, otherwise 75 with an open
                  critical finding, otherwise 0.
                </li>
                <li>
                  <code>score = min(100, max(override or weighted, floor))</code>. An approved,
                  unexpired override replaces the weighted value but cannot go below the floor.
                </li>
                <li>Level: 75 and above critical, 50 high, 25 medium, below that low.</li>
              </ol>
              <p>
                Each history row stores the inputs, the model version, the previous score, the
                reason and the breakdown by factor. History rows cannot be changed.
              </p>
              <h3>Inherent risk at intake</h3>
              <p>
                Start at 10. Add 20 for each sensitive data type (at most 40), 5 for any other data,
                25 for production access, 18 for internal network or 8 for other access, 15 for
                annual value of 250,000 or more or 8 from 50,000, and 10 for a single source. Cap at
                100.
              </p>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Known limitations",
          body: (
            <ul>
              <li>
                Factor weights are illustrative defaults for a demo, not a validated risk model.
              </li>
              <li>
                The audit trail is append-only to application users, not tamper-evident: a database
                operator could alter it.
              </li>
              <li>Large page text and token hashes are left out of audit copies.</li>
              <li>AI cost is a deliberately high flat estimate, not billing data.</li>
              <li>Extraction can be wrong or incomplete. It is not legal advice.</li>
              <li>Framework references are reviewer mappings, not claims of compliance.</li>
            </ul>
          ),
        },
        {
          id: "tests",
          title: "Test evidence",
          body: (
            <>
              <h3 id="run-results">Run results</h3>
              {lastRun ? (
                <FactTable
                  caption={`Test run of ${lastRun.date}`}
                  head={["Command", "Result"]}
                  rows={lastRun.commands.map((c) => [
                    <code key={c.command}>{c.command}</code>,
                    c.result,
                  ])}
                />
              ) : (
                <p>
                  Not yet recorded. The list below shows which tests exist; it does not say they
                  passed.
                </p>
              )}
              {tests.map((file) => (
                <details key={file.file} className="border-b">
                  <summary className="cursor-pointer py-1.5">
                    <code>{file.file}</code>
                    <span className="ml-2 text-sm text-muted-foreground">
                      {file.names.length} named tests
                    </span>
                  </summary>
                  <ul className="pb-3">
                    {file.names.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </details>
              ))}
            </>
          ),
        },
      ]}
    />
  );
}
