import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { rateLimit, requireContext } from "@/lib/tenancy/context";
import { policySchema } from "@/lib/vendors/settings-schema";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("workspace.configure");
  await rateLimit(ctx.sys(), `policy:${ctx.userId}`, 60, 3600);
  const { id, ...policy } = await parseJson(request, policySchema);
  const db = ctx.sys({ reason: "Approval policy edited" });
  if (!id) {
    await must(db.from("approval_policies").insert({ ...policy, workspace_id: ctx.workspace.id }));
  } else {
    const current = await must(
      db
        .from("approval_policies")
        .select("version")
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .single(),
    );
    // Requests already in flight keep their own policy_snapshot.
    await must(
      db
        .from("approval_policies")
        .update({ ...policy, version: current.version + 1 })
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .select("id")
        .single(),
    );
  }
  return { message: "Approval policy saved" };
});
