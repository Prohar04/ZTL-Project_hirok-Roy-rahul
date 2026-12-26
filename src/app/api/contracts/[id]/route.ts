import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { analyzeClauses } from "@/lib/contracts/clauses";
import { retryExtraction, startManualEntry, updateObligation, verifyField } from "@/lib/contracts/service";
import { syncContract } from "@/lib/contracts/sync";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 120;

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("field"), fieldId: z.uuid(), confirm: z.boolean().optional(), value: z.string().max(1000).nullish(), page: z.number().int().positive().nullish(), quote: z.string().max(2000).nullish() }),
  z.object({ action: z.literal("manual"), versionId: z.uuid() }),
  z.object({ action: z.literal("retry"), versionId: z.uuid() }),
  z.object({ action: z.literal("reanalyze") }),
  z.object({ action: z.literal("clause"), clauseId: z.uuid(), status: z.enum(["open", "accepted", "resolved"]) }),
  z.object({ action: z.literal("obligation"), obligationId: z.uuid(), status: z.enum(["open", "done", "waived"]).nullish(), ownerId: z.uuid().nullish(), dueDate: z.iso.date().nullish() }),
  z.object({ action: z.literal("status"), status: z.enum(["draft", "active", "expired", "terminated"]) }),
]);

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("contract.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  const ws = ctx.workspace.id;
  // Child ids are checked against the workspace by each operation; this pins the contract itself.
  await must(ctx.sys().from("contracts").select("id").eq("id", id).eq("workspace_id", ws).single());

  if (input.action === "field") await verifyField(ctx, input.fieldId, input);
  else if (input.action === "manual") await startManualEntry(ctx, input.versionId);
  else if (input.action === "retry") await retryExtraction(ctx, input.versionId);
  else if (input.action === "reanalyze") await analyzeClauses(ctx, id);
  else if (input.action === "clause") await must(ctx.sys().from("contract_clauses").update({ status: input.status }).eq("id", input.clauseId).eq("workspace_id", ws).select("id").single());
  else if (input.action === "obligation") await updateObligation(ctx, input.obligationId, { status: input.status ?? undefined, ownerId: input.ownerId, dueDate: input.dueDate });
  else {
    await must(ctx.sys().from("contracts").update({ status: input.status }).eq("id", id).eq("workspace_id", ws));
    await syncContract(ctx, id);
  }
  return null;
});
