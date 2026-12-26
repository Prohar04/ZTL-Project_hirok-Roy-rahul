import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { budgetInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const input = await parseJson(request, budgetInput);
  await must(ctx.sys().from("budgets").upsert(
    { workspace_id: ctx.workspace.id, department_id: input.departmentId, fiscal_year: input.fiscalYear, amount: input.amount },
    { onConflict: "workspace_id,department_id,fiscal_year" },
  ));
  return null;
});
