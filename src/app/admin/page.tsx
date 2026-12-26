import type { Metadata } from "next";

import { DocPage } from "@/components/docs/doc-page";
import { FactTable } from "@/components/docs/fact-table";
import { adminTables } from "@/lib/demo/admin";

export const metadata: Metadata = { title: "Platform admin (synthetic)", robots: { index: false } };

export default function AdminPage() {
  return (
    <DocPage
      title="Platform admin"
      lead={
        <p>
          <strong>Synthetic and read-only.</strong> Every row on this page is invented. There is no
          admin sign-in, no real tenant data and no control that changes anything. Real operator
          tasks happen in Vercel and Supabase.
        </p>
      }
      sections={adminTables.map((table) => ({
        id: table.id,
        title: table.title,
        body: <FactTable caption={table.title} head={table.head} rows={table.rows} />,
      }))}
    />
  );
}
