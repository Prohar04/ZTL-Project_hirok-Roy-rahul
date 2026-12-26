import type { Metadata } from "next";
import Link from "next/link";

import { DocPage } from "@/components/docs/doc-page";
import { FactTable } from "@/components/docs/fact-table";
import { lifecycle } from "@/lib/content/landing";

export const metadata: Metadata = { title: "Presentation" };

export default function PresentationPage() {
  return (
    <DocPage
      title="Presentation"
      lead={
        <p>
          VendorOS in one read. For slides, open the{" "}
          <Link className="underline" href="/pitchdeck">
            pitch deck
          </Link>
          .
        </p>
      }
      sections={[
        {
          id: "problem",
          title: "The problem",
          body: (
            <ul>
              <li>
                Vendor knowledge is split across email, spreadsheets, shared drives and one
                person&apos;s memory.
              </li>
              <li>
                Security reviews happen once at onboarding, then go stale while certificates expire.
              </li>
              <li>Contracts renew automatically because the notice date was buried in a clause.</li>
              <li>
                When asked why a vendor was approved, nobody can show what was known at the time.
              </li>
            </ul>
          ),
        },
        {
          id: "solution",
          title: "The solution",
          body: (
            <p>
              One record for each supplier, carrying its evidence, assessment, contract, spend and
              history. AI does the reading, drafting and watching. Accountable people make every
              decision, and each decision can be reconstructed.
            </p>
          ),
        },
        {
          id: "market",
          title: "Who needs it",
          body: (
            <>
              <p>
                Organisations that rely on outside suppliers with access to their data or
                operations, and have to show how they oversee them: financial services, healthcare,
                software, manufacturing, retail and the public sector. The first fit is a mid-size
                company whose process has outgrown spreadsheets but which cannot staff a large risk
                programme.
              </p>
              <p>
                No market size is claimed here, because we have not done the research to support
                one.
              </p>
            </>
          ),
        },
        {
          id: "difference",
          title: "What is different",
          body: (
            <FactTable
              caption="Common practice compared with VendorOS"
              head={["Common practice", "VendorOS"]}
              rows={[
                ["A risk rating someone typed", "A versioned formula with every factor shown"],
                ["Missing evidence quietly ignored", "Unknown counts against the vendor"],
                ["AI answers taken on trust", "Quotes and pages cited; unverified until confirmed"],
                ["Vendors need accounts", "One expiring link"],
                [
                  "Risk tools and procurement tools apart",
                  "Risk, contract and spend on one record",
                ],
              ]}
            />
          ),
        },
        {
          id: "workflows",
          title: "Workflows",
          body: (
            <>
              <ol>
                {lifecycle.map((item) => (
                  <li key={item.step}>
                    <strong>{item.step}.</strong> {item.detail}
                  </li>
                ))}
              </ol>
              <p>
                Try each one in the{" "}
                <Link className="underline" href="/demo-user">
                  guided demo
                </Link>
                .
              </p>
            </>
          ),
        },
        {
          id: "impact",
          title: "Intended impact",
          body: (
            <>
              <p>
                These are the outcomes the product is designed for. None has been measured with
                customers.
              </p>
              <ul>
                <li>Less time chasing answers and rereading documents.</li>
                <li>No renewal that passes its notice date unnoticed.</li>
                <li>Review effort spent where sensitive data and dependence are greatest.</li>
                <li>An audit answer that takes minutes to assemble.</li>
              </ul>
            </>
          ),
        },
      ]}
    />
  );
}
