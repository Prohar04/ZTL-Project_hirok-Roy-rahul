import type { Metadata } from "next";

import { DocPage } from "@/components/docs/doc-page";
import { Unverified } from "@/components/docs/unverified";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <DocPage
      title="Terms of service"
      lead={
        <p>
          For the VendorOS demonstration. Last updated 26 December 2026. They have not been reviewed
          by a lawyer.
        </p>
      }
      sections={[
        {
          id: "service",
          title: "The service",
          body: (
            <p>
              VendorOS is offered free, as a demonstration with synthetic data. No account is
              created and nothing can be bought. It may change, reset or stop at any time, without
              notice.
            </p>
          ),
        },
        {
          id: "workspace",
          title: "Your workspace",
          body: (
            <p>
              It belongs to an anonymous session in your browser. Clearing browser data or changing
              device loses it. You can export and delete your data in workspace Settings. Abandoned
              workspaces are deleted after 30 days.
              <Unverified />
            </p>
          ),
        },
        {
          id: "use",
          title: "Acceptable use",
          body: (
            <ul>
              <li>
                Do not enter real personal, confidential or regulated data, or files you may not
                share.
              </li>
              <li>
                Do not upload malware, or try to reach another visitor&apos;s data or get round
                limits.
              </li>
              <li>Share a portal link only with the person it is meant for.</li>
            </ul>
          ),
        },
        {
          id: "advice",
          title: "No advice",
          body: (
            <p>
              Scores, extractions, AI output and framework mappings are aids to a reviewer. They are
              not legal, security or financial advice and do not certify compliance. AI processing,
              by Google Gemini or another configured provider, can be wrong.
            </p>
          ),
        },
        {
          id: "simulation",
          title: "Simulations",
          body: (
            <p>
              Screening, email, signatures and other integrations are simulated. Nothing is sent,
              signed or paid.
            </p>
          ),
        },
        {
          id: "liability",
          title: "Liability",
          body: (
            <p>
              The demonstration is provided as is, without warranty. To the extent the law allows,
              we are not liable for loss arising from its use.
            </p>
          ),
        },
      ]}
    />
  );
}
