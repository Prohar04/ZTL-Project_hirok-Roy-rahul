import type { Metadata } from "next";

import { DocPage } from "@/components/docs/doc-page";
import { FactTable } from "@/components/docs/fact-table";
import { SystemDiagram } from "@/components/docs/system-diagram";
import { Unverified } from "@/components/docs/unverified";

export const metadata: Metadata = { title: "Architecture" };

export default function ArchitecturePage() {
  return (
    <DocPage
      title="Architecture"
      lead={
        <p>
          A modular monolith: one Next.js application on Vercel and one Supabase project. Rules that
          must never be skipped live in the database.
        </p>
      }
      sections={[
        { id: "diagram", title: "System", body: <SystemDiagram /> },
        {
          id: "domains",
          title: "Domain boundaries",
          body: (
            <>
              <p>
                Pages compose, Route Handlers authorise and validate, domain code decides, and the
                database enforces what cannot be left to code.
              </p>
              <FactTable
                caption="Code areas and what they own"
                head={["Area", "Owns", "Code"]}
                rows={[
                  [
                    "Session and tenancy",
                    "Anonymous session, workspace, acting role",
                    "src/lib/tenancy, supabase, auth",
                  ],
                  ["Domain rules", "Scoring, dates, money, vendor states", "src/lib/domain"],
                  ["Workflow", "Approvals, tasks, notifications, automations", "src/lib/workflow"],
                  [
                    "Risk and evidence",
                    "Assessments, factor values, questionnaires",
                    "src/lib/risk, questionnaires",
                  ],
                  [
                    "Contracts",
                    "Parsing, extraction, playbook, renewals",
                    "src/lib/contracts, documents",
                  ],
                  ["AI", "The only path to a model", "src/lib/ai"],
                  ["External systems", "Replaceable adapters", "src/lib/adapters"],
                  ["Demo data", "Synthetic tenants and industry packs", "src/lib/seed, packs"],
                ]}
              />
            </>
          ),
        },
        {
          id: "requests",
          title: "Request flow",
          body: (
            <ol>
              <li>The proxy refreshes the Supabase session cookie.</li>
              <li>
                The server resolves the anonymous user, their active workspace and the staff member
                they are acting as.
              </li>
              <li>
                Reads run as that role, so Row Level Security hides what the role may not see.
              </li>
              <li>
                A write goes to a Route Handler, which checks the role&apos;s permission and
                validates the body with Zod.
              </li>
              <li>
                The database accepts it only with the server key and within the caller&apos;s own
                workspace, and records an audit event.
              </li>
              <li>
                Changes that must happen together, such as a decision and its effect, run in one
                database function.
              </li>
            </ol>
          ),
        },
        {
          id: "events",
          title: "Event flows",
          body: (
            <>
              <h3>Background jobs</h3>
              <p>
                Work such as document parsing is queued in <code>outbox_jobs</code> with a dedupe
                key and runs once the response has been sent. A failed job is retried up to three
                times. A visit catches up date checks, stale scores and waiting jobs; the daily cron
                does the same for visitors who did not come back.
              </p>
              <h3>Date checks</h3>
              <p>
                One idempotent database function expires evidence, exceptions and overrides, raises
                renewal and overdue alerts, and escalates late tasks.
              </p>
              <h3>Monitoring events</h3>
              <p>
                An event is stored once per provider and event id, matched to a vendor, and can
                reopen an assessment, recalculate the score and create tasks. Replaying it changes
                nothing. The simulator uses the same path as a real event would.
                <Unverified />
              </p>
              <h3>Automations</h3>
              <p>
                A trigger, condition and action rule runs once per event, enforced by a unique
                execution record.
              </p>
            </>
          ),
        },
        {
          id: "ai",
          title: "AI orchestration",
          body: (
            <>
              <p>
                Five agents (intake, assessment, contract, monitoring, analytics) share one call
                path. For each model call it:
              </p>
              <ol>
                <li>stops if AI is paused for the workspace;</li>
                <li>checks the global daily spend cap and the session&apos;s hourly limit;</li>
                <li>fences third-party text as untrusted data that cannot give instructions;</li>
                <li>asks for output that must match a schema, with a 45 second timeout;</li>
                <li>
                  falls back to a rule-based result, labelled as such, when no model is available or
                  the call fails;
                </li>
                <li>
                  logs agent, provider, model, prompt version, input, output, tokens and estimated
                  cost.
                </li>
              </ol>
              <p>
                Agents do not get database access or SQL. Autonomy policies decide whether an action
                is observed, recommended, sent for approval or carried out, and each action has an
                idempotency key.
                <Unverified />
              </p>
              <p>
                Scores are never produced by a model. A model may propose a factor value; only an
                accepted value counts.
              </p>
            </>
          ),
        },
        {
          id: "adapters",
          title: "Adapters",
          body: (
            <FactTable
              caption="Integration adapters and their state"
              head={["Adapter", "State in this demo"]}
              rows={[
                [
                  "Screening",
                  "Simulated: an invented watchlist. Matches stay possible until a person decides.",
                ],
                ["Notification", "In-app. Email is recorded as simulated; nothing is sent."],
                ["AI", "Real model when a key is configured, otherwise labelled rules."],
                [
                  "Ratings, company data, spend, signature",
                  <span key="other">
                    No provider connected. Shown as simulation or disconnected.
                    <Unverified />
                  </span>,
                ],
              ]}
            />
          ),
        },
        {
          id: "deployment",
          title: "Deployment",
          body: (
            <ul>
              <li>
                Next.js on Vercel, functions in dub1, one cron job at 03:00 UTC on{" "}
                <code>/api/cron/daily</code>.
              </li>
              <li>
                Supabase holds the schema in <code>supabase/migrations</code>. The app key&apos;s
                hash is registered once per database.
              </li>
              <li>
                Secrets are environment variables without the <code>NEXT_PUBLIC_</code> prefix. The
                build succeeds without them.
              </li>
              <li>
                Files upload straight to Storage, so they do not pass through a function&apos;s body
                limit.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
