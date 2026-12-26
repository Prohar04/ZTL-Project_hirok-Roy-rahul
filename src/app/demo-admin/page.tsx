import type { Metadata } from "next";
import Link from "next/link";

import { TenantSwitch } from "@/components/demo/tenant-switch";
import { Unverified } from "@/components/docs/unverified";
import { SiteShell } from "@/components/marketing/site-shell";

export const metadata: Metadata = { title: "Admin demo" };

export default function DemoAdminPage() {
  return (
    <SiteShell>
      <div className="max-w-3xl py-12">
        <h1 className="font-heading text-4xl sm:text-5xl">Admin demo</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Run a workspace as its owner, using a second, separate tenant: Harbor Lane Clinics. Its
          records are not shared with your main demo company.
        </p>
        <ol className="my-6 list-decimal space-y-1.5 pl-5">
          <li>
            Switch to Harbor Lane Clinics. Your workspaces are created first if you have none.
          </li>
          <li>Look at who can do what, change a setting and set how far AI may act on its own.</li>
          <li>Read the audit log to see those changes recorded.</li>
        </ol>
        <p className="mb-6 text-sm">
          The screens these steps open are still being checked.
          <Unverified />
        </p>
        <TenantSwitch />
        <p className="mt-8 text-sm text-muted-foreground">
          Looking for the platform operator&apos;s view? The{" "}
          <Link href="/admin" className="underline">
            platform admin page
          </Link>{" "}
          is synthetic and read-only.
        </p>
      </div>
    </SiteShell>
  );
}
