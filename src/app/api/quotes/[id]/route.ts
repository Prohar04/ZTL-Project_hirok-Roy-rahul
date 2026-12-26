import { z } from "zod";

import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

/** Selects one quote and clears the others for the same request. */
export const POST = apiHandler(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("spend.manage");
  const id = z.uuid().parse((await params).id);
  const db = ctx.sys();
  const quote = await must(db.from("quotes").select("request_title").eq("id", id).eq("workspace_id", ctx.workspace.id).single());
  await must(db.from("quotes").update({ selected: false }).eq("workspace_id", ctx.workspace.id).eq("request_title", quote.request_title).neq("id", id));
  await must(db.from("quotes").update({ selected: true }).eq("workspace_id", ctx.workspace.id).eq("id", id));
  return { message: "Quote selected." };
});
