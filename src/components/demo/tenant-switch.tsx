"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { apiFetch } from "@/lib/api/client";
import { createClient } from "@/lib/supabase/client";

const tenants = { isolation: "Harbor Lane Clinics", primary: "Northwind Meridian Group" } as const;
type Kind = keyof typeof tenants;

const areas = [
  { href: "/app/team", label: "Team and roles" },
  { href: "/app/settings", label: "Settings" },
  { href: "/app/autonomy", label: "AI Autonomy Center" },
  { href: "/app/audit", label: "Audit Log" },
];

/** Creates the visitor's workspaces if needed, then makes one of them active. */
async function open(kind: Kind) {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw new Error(error.message);
  }
  await apiFetch("/api/workspace/bootstrap", { method: "POST" });
  const { data: workspace, error } = await supabase
    .from("workspaces")
    .select("id")
    .eq("kind", kind)
    .eq("status", "active")
    .single();
  if (error) throw new Error("The demo workspace could not be found. Reload and try again.");
  await apiFetch("/api/workspace/switch", {
    method: "POST",
    body: JSON.stringify({ workspaceId: workspace.id }),
  });
}

export function TenantSwitch() {
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function switchTo(kind: Kind) {
    setBusy(true);
    setError(null);
    try {
      await open(kind);
      setActive(kind);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not switch workspace.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={busy} onClick={() => switchTo("isolation")}>
          Switch to {tenants.isolation}
        </Button>
        <Button size="lg" variant="outline" disabled={busy} onClick={() => switchTo("primary")}>
          Switch back to {tenants.primary}
        </Button>
        {busy && (
          <span role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> Preparing the workspace
          </span>
        )}
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>The workspace did not change</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {active && (
        <div role="status">
          <p className="mb-2">
            You are now in <strong>{tenants[active]}</strong>. Open:
          </p>
          <ul className="flex flex-wrap gap-2">
            {areas.map((area) => (
              <li key={area.href}>
                <Button asChild variant="outline">
                  <Link href={area.href} prefetch={false}>
                    {area.label}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
