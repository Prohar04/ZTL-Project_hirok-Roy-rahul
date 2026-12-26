import "server-only";

import { today } from "@/lib/domain/dates";
import { applyPack } from "@/lib/packs";
import type { Db } from "@/lib/supabase/server";
import type { Tables, TablesInsert } from "@/types/database";

import { buildSeed, insertOrder, settings, type Kind } from "./build";

/**
 * Fills a new workspace with synthetic data and returns the staff id the visitor starts as (owner).
 * `db` sends x-seed, so per-row audit entries are suppressed. Owned by the seed module.
 */
export async function seedWorkspace(db: Db, workspace: Tables<"workspaces">): Promise<string> {
  const kind: Kind = workspace.kind === "isolation" ? "isolation" : "primary";
  const check = (step: string, { error }: { error: { message: string } | null }) => {
    if (error) throw new Error(`Seeding ${step} failed: ${error.message}`);
  };

  check(
    "workspace settings",
    await db
      .from("workspaces")
      .update({ ...settings[kind], setup_completed: true })
      .eq("id", workspace.id),
  );
  const model = await applyPack(db, workspace.id, settings[kind].industry);
  const { rows, ownerStaffId, versionIds } = buildSeed(kind, workspace, today(), model);

  for (const table of insertOrder) {
    const batch = rows[table];
    if (!batch?.length) continue;
    // One table name stands in for all: the row types are checked where they are built.
    check(
      table,
      await db
        .from(table as "vendors")
        .insert(batch as TablesInsert<"vendors">[], { defaultToNull: false }),
    );
  }
  // Questions can only be added to a draft, so publishing comes last.
  check(
    "questionnaire publish",
    await db
      .from("questionnaire_versions")
      .update({ status: "published", published_at: new Date().toISOString() })
      .in("id", versionIds),
  );

  return ownerStaffId;
}
