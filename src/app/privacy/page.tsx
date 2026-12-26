import type { Metadata } from "next";

import { DocPage } from "@/components/docs/doc-page";
import { Unverified } from "@/components/docs/unverified";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <DocPage
      title="Privacy policy"
      lead={
        <p>
          For the VendorOS demonstration. Last updated 26 December 2026. It has not been reviewed by
          a lawyer.
        </p>
      }
      sections={[
        {
          id: "collect",
          title: "What is processed",
          body: (
            <ul>
              <li>An anonymous user id in a cookie. No name, email or password is asked of you.</li>
              <li>
                What you type or upload in your workspace, and what a vendor submits through a
                portal link.
              </li>
              <li>
                Your IP address, to limit how many workspaces one address can create, and in the
                hosting providers&apos; request logs.
              </li>
              <li>When your workspace was last visited, to remove abandoned ones.</li>
            </ul>
          ),
        },
        {
          id: "session",
          title: "Your anonymous session",
          body: (
            <p>
              Your workspace is tied to this browser.{" "}
              <strong>Clearing browser data or changing device loses it</strong>, and it cannot be
              recovered. Export what you want to keep first.
            </p>
          ),
        },
        {
          id: "ai",
          title: "AI processing",
          body: (
            <p>
              When an AI provider is configured (Google Gemini, or OpenAI), text from your
              workspace, including uploaded documents and vendor answers, is sent to it from our
              server to produce extractions, drafts and answers. The provider&apos;s terms then
              apply. Without a provider, rule-based processing runs and nothing is sent. You can
              pause AI in your workspace.
            </p>
          ),
        },
        {
          id: "contacts",
          title: "Vendor contacts",
          body: (
            <p>
              If you record a vendor contact, you are responsible for having a lawful basis, and the
              record keeps the consent date and basis. The demo sends no email to anyone. Use
              fictitious contacts.
            </p>
          ),
        },
        {
          id: "where",
          title: "Who handles it",
          body: (
            <p>
              Vercel hosts the application and Supabase stores the database and files. We do not
              sell data or use advertising or analytics trackers.
            </p>
          ),
        },
        {
          id: "retention",
          title: "Retention",
          body: (
            <p>
              A workspace not visited for 30 days is deleted with its files by a daily job. A reset
              workspace is deleted after about a day. Rate limit counters are removed after two
              days. The{" "}
              <a className="underline" href="/data#retention">
                data model page
              </a>{" "}
              lists each case.
            </p>
          ),
        },
        {
          id: "rights",
          title: "Export and deletion",
          body: (
            <p>
              In workspace Settings you can export your data and delete it. Deletion removes your
              workspaces, files and anonymous user. Providers&apos; backups and logs expire on their
              own schedules.
              <Unverified />
            </p>
          ),
        },
      ]}
    />
  );
}
