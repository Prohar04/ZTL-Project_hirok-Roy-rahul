import type { Metadata } from "next";
import { after } from "next/server";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app/app-shell";
import { WorkspaceGate } from "@/components/app/workspace-gate";
import { must } from "@/lib/db";
import { refreshWorkspace } from "@/lib/jobs/run";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: { default: "Workspace", template: "%s · VendorOS" }, robots: { index: false } };
export const maxDuration = 120;

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const ctx = await getContext();
  if (!ctx) return <WorkspaceGate configured={isSupabaseConfigured()} />;

  const [workspaces, staff, notifications] = await Promise.all([
    // Errors reach error.tsx instead of rendering an empty header.
    must(ctx.db.from("workspaces").select("id, name").eq("status", "active").order("kind", { ascending: false })),
    must(ctx.db.from("staff").select("id, name, role").eq("workspace_id", ctx.workspace.id).eq("active", true).order("role")),
    must(ctx.db.from("notification_events").select("id, title, body, link, read_at, delivery")
      .eq("workspace_id", ctx.workspace.id).or(`recipient_id.eq.${ctx.staff.id},recipient_role.eq.${ctx.role}`)
      .order("created_at", { ascending: false }).limit(20)),
  ]);

  after(async () => {
    // A missed update matters: idle sessions are purged.
    const { error } = await ctx.sys().from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("user_id", ctx.userId);
    if (error) console.error("Could not record activity:", error.message);
    await refreshWorkspace(ctx).catch((error) => console.error("Workspace refresh failed:", error));
  });

  return (
    <AppShell
      workspace={ctx.workspace}
      workspaces={workspaces}
      staffId={ctx.staff.id}
      staff={staff}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
