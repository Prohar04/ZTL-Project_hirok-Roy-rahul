import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { applyPack } from "@/lib/packs";
import { requireContext } from "@/lib/tenancy/context";
import { workspaceSchema } from "@/lib/vendors/settings-schema";

export const maxDuration = 60;

export const PATCH = apiHandler(async (request: Request) => {
  const ctx = await requireContext("workspace.configure");
  const { legal_name, website, description, regions, ...settings } = await parseJson(
    request,
    workspaceSchema,
  );
  const db = ctx.sys({ reason: "Workspace settings" });
  const id = ctx.workspace.id;
  const industryChanged = settings.industry !== ctx.workspace.industry;
  const configured = await must(
    db
      .from("industry_configurations")
      .select("id")
      .eq("workspace_id", id)
      .eq("active", true)
      .eq("industry", settings.industry)
      .limit(1),
  );

  // Before the workspace update: if it fails, saving again retries it.
  if (industryChanged || !configured.length) await applyPack(db, id, settings.industry);
  await must(
    db.from("organization_profiles").upsert(
      {
        workspace_id: id,
        legal_name,
        website,
        description,
        regions:
          regions
            ?.split(",")
            .map((r) => r.trim())
            .filter(Boolean) ?? [],
      },
      { onConflict: "workspace_id" },
    ),
  );
  await must(
    db
      .from("workspaces")
      .update({ ...settings, setup_completed: true })
      .eq("id", id)
      .select("id")
      .single(),
  );
  return {
    message: industryChanged
      ? "Saved. The industry pack was applied and vendors will be rescored."
      : "Saved",
    reload: true,
  };
});
