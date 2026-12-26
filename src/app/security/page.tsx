import type { Metadata } from "next";

import { DocPage } from "@/components/docs/doc-page";
import { FactTable } from "@/components/docs/fact-table";
import { Unverified } from "@/components/docs/unverified";

export const metadata: Metadata = { title: "Security" };

export default function SecurityPage() {
  return (
    <DocPage
      title="Security"
      lead={
        <p>
          How a product with no login keeps one visitor out of another&apos;s data, and what it does
          not protect against.
        </p>
      }
      sections={[
        {
          id: "sessions",
          title: "Sessions",
          body: (
            <>
              <p>
                There are no passwords, sign-in links or OAuth. The browser gets a Supabase
                anonymous session, and its user id owns the workspace. The session is kept in
                cookies and refreshed on each request. Server code checks the token&apos;s claims
                rather than trusting the stored session.
              </p>
              <p>
                Clearing browser data or changing device loses access. There is no recovery, by
                design.
              </p>
            </>
          ),
        },
        {
          id: "authorization",
          title: "Authorization",
          body: (
            <ul>
              <li>
                A visitor acts as one staff record at a time. The server stores which, so it cannot
                be changed by editing a request.
              </li>
              <li>
                Each write checks the role&apos;s permission in server code. The permission table is
                on the audit page.
              </li>
              <li>
                The database refuses anyone deciding their own approval request or accepting their
                own exception.
              </li>
              <li>
                The role switcher never grants platform admin. The platform admin page is synthetic
                and read-only.
              </li>
            </ul>
          ),
        },
        {
          id: "isolation",
          title: "Isolation and RLS",
          body: (
            <ul>
              <li>
                Row Level Security is enabled on every table. Reads are limited to the caller&apos;s
                workspaces and the acting role.
              </li>
              <li>
                Writes also require a server-only key sent in a header. A visitor calling the
                database directly with their own token and the public key cannot write tables, so
                validation cannot be skipped.
              </li>
              <li>Composite foreign keys stop a record referring into another workspace.</li>
              <li>
                Visitor requests never use the service role. Only the cron job uses it, to delete
                files and finish waiting jobs.
              </li>
            </ul>
          ),
        },
        {
          id: "portal",
          title: "Vendor portal links",
          body: (
            <ul>
              <li>The link carries a random token. Only its SHA-256 hash is stored.</li>
              <li>A link expires, can be revoked, and allows 120 requests a minute.</li>
              <li>
                The portal has no table access: database functions return only that vendor&apos;s
                questionnaires, never scores, tiers, findings or other vendors.
              </li>
              <li>Portal responses send no-referrer, noindex and no-store.</li>
            </ul>
          ),
        },
        {
          id: "files",
          title: "File handling",
          body: (
            <ul>
              <li>
                One private bucket with a folder per workspace. Another session cannot read, sign or
                add files there.
              </li>
              <li>
                PDF, Word (.docx), plain text, PNG and JPEG only, up to 10 MB each, and 40 files per
                workspace.
              </li>
              <li>
                A vendor upload needs a one-time path valid for ten minutes, at most 15 a day per
                link.
              </li>
              <li>
                PDFs over 100 pages are not parsed. Scans without text are marked as needing OCR.
              </li>
              <li>
                Downloads use short-lived signed URLs.
                <Unverified />
              </li>
              <li>Files are not scanned for malware.</li>
            </ul>
          ),
        },
        {
          id: "secrets",
          title: "Secrets",
          body: (
            <p>
              The browser only holds the Supabase URL and publishable key, which are public by
              design. The app key, cron secret, Supabase secret key and AI keys are server
              environment variables with no <code>NEXT_PUBLIC_</code> prefix. The database stores
              only a hash of the app key.
            </p>
          ),
        },
        {
          id: "abuse",
          title: "Abuse controls",
          body: (
            <>
              <FactTable
                caption="Default limits"
                head={["Action", "Default limit"]}
                rows={[
                  ["New demo workspaces", "10 an hour for each IP address"],
                  ["Demo reset", "5 an hour for each session"],
                  [
                    "AI calls",
                    "60 an hour for each session, and a spend cap of US$2 a day across everyone",
                  ],
                  ["Vendor portal", "120 requests a minute and 15 uploads a day for each link"],
                  ["Files", "40 for each workspace, 10 MB each"],
                ]}
              />
              <p>
                CSV exports neutralise spreadsheet formulas. Pages are sent with nosniff, frame
                denial and a restrictive permissions policy. There is no CAPTCHA or bot challenge.
              </p>
            </>
          ),
        },
        {
          id: "ai",
          title: "AI threats",
          body: (
            <ul>
              <li>
                Vendors have a motive to steer their assessment, so answers, uploads, contracts and
                feed items are treated as data, never instructions.
              </li>
              <li>
                Untrusted text is fenced, and the model is told it cannot change its task, scores,
                approvals or policy.
              </li>
              <li>
                Output must match a schema. Extracted values and prefills stay unverified until a
                person confirms them.
              </li>
              <li>The score comes from a formula in code, so no text in a document can set it.</li>
              <li>AI can be paused for a workspace at once.</li>
              <li>
                Fencing reduces prompt injection but cannot rule it out. A person reviews what
                matters.
              </li>
            </ul>
          ),
        },
        {
          id: "webhooks",
          title: "Webhooks",
          body: (
            <p>
              Inbound monitoring webhooks stay disabled until a webhook secret is configured. Each
              request is authenticated with it, stored once per event id so a replay does nothing,
              and failures are recorded.
              <Unverified />
            </p>
          ),
        },
        {
          id: "privacy",
          title: "Privacy",
          body: (
            <p>
              The demo data is synthetic, on reserved example domains. What you type or upload is
              processed as described in the{" "}
              <a className="underline" href="/privacy">
                privacy policy
              </a>
              , including by the AI provider when one is configured. Do not enter real personal or
              confidential data.
            </p>
          ),
        },
        {
          id: "incidents",
          title: "Incident response",
          body: (
            <>
              <p>
                There is no on-call rota or automated alerting. These are the operator&apos;s steps.
              </p>
              <ol>
                <li>
                  Contain: set <code>AI_DISABLED=1</code> to stop model calls, or turn off anonymous
                  sign-ins in Supabase to stop new sessions.
                </li>
                <li>
                  Rotate: a new app key (register its hash in the database, then update Vercel),
                  cron secret, Supabase secret key and AI key as needed.
                </li>
                <li>Revoke affected portal links.</li>
                <li>Investigate with audit events and the Vercel and Supabase logs.</li>
                <li>Tell anyone whose data was affected, as the law requires.</li>
              </ol>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Known limitations",
          body: (
            <ul>
              <li>
                Portal tokens are part of the URL path, so they appear in the hosting
                platform&apos;s request logs.
              </li>
              <li>No malware scanner.</li>
              <li>No Content Security Policy header.</li>
              <li>No CAPTCHA; abuse is limited by rate limits and caps.</li>
              <li>
                Role checks on writes are enforced by server code. The database enforces the server
                key, the workspace and the segregation rules.
              </li>
              <li>
                The app key is powerful: whoever holds it can run server-only functions, including
                the purge of idle demo users. Treat it like a password.
              </li>
              <li>No independent penetration test or certification.</li>
            </ul>
          ),
        },
      ]}
    />
  );
}
