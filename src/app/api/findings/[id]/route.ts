import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { addRemediation, getFinding, moveFinding } from "@/lib/risk/findings";
import { severities } from "@/lib/risk/pure";
import { rescoreVendor } from "@/lib/risk/rescore";
import { requireContext } from "@/lib/tenancy/context";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["confirm", "dismiss", "close", "reopen"]), reason: z.string().trim().max(500).nullish() }),
  z.object({ action: z.literal("assign"), severity: z.enum(severities), owner_id: z.uuid().nullish(), due_date: z.iso.date().nullish() }),
  z.object({
    action: z.literal("remediate"), title: z.string().trim().min(3).max(200), owner_id: z.uuid().nullish(),
    due_date: z.iso.date().nullish(), notes: z.string().trim().max(1000).nullish(),
  }),
]);

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("finding.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  if (input.action === "remediate") {
    const { action, ...remediation } = input;
    void action;
    await addRemediation(ctx, id, remediation);
  } else if (input.action === "assign") {
    const finding = await getFinding(ctx, id);
    await must(ctx.sys().from("findings").update({ severity: input.severity, owner_id: input.owner_id ?? null, due_date: input.due_date ?? null }).eq("id", id));
    await rescoreVendor(ctx, finding.vendor_id, `Finding reassigned or re-rated: ${finding.title}`);
  } else {
    await moveFinding(ctx, id, input.action, input.reason ?? "");
  }
  return null;
});
