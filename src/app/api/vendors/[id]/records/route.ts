import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";
import { getVendor } from "@/lib/vendors/onboarding";
import { recordSchema, recordTables } from "@/lib/vendors/schema";

type Params = { params: Promise<{ id: string }> };

export const POST = apiHandler(async (request: Request, { params }: Params) => {
  const ctx = await requireContext("vendor.edit");
  const vendorId = z.guid().parse((await params).id);
  await getVendor(ctx, vendorId);
  const input = await parseJson(request, recordSchema);
  const db = ctx.sys();
  const owner = { workspace_id: ctx.workspace.id, vendor_id: vendorId };

  if (input.kind === "contact") {
    const { kind, consent, consent_basis, ...contact } = input;
    if (consent && !consent_basis)
      throw new ApiError(400, "consent_basis", "Say how consent was given.");
    await must(
      db
        .from(recordTables[kind])
        .insert({
          ...owner,
          ...contact,
          consent_recorded_at: consent ? new Date().toISOString() : null,
          consent_basis: consent ? consent_basis : null,
        }),
    );
  } else if (input.kind === "service") {
    const { kind, ...row } = input;
    await must(db.from(recordTables[kind]).insert({ ...owner, ...row }));
  } else if (input.kind === "identifier") {
    const { kind, ...row } = input;
    await must(db.from(recordTables[kind]).insert({ ...owner, ...row }));
  } else {
    const { kind, ...row } = input;
    await must(db.from(recordTables[kind]).insert({ ...owner, ...row }));
  }
  return { message: "Added" };
});

export const DELETE = apiHandler(async (request: Request, { params }: Params) => {
  const ctx = await requireContext("vendor.edit");
  const vendorId = z.guid().parse((await params).id);
  const query = new URL(request.url).searchParams;
  const kind = z
    .enum(["contact", "service", "identifier", "relationship"])
    .parse(query.get("kind"));
  await must(
    ctx
      .sys()
      .from(recordTables[kind])
      .delete()
      .eq("id", z.guid().parse(query.get("record")))
      .eq("vendor_id", vendorId)
      .eq("workspace_id", ctx.workspace.id)
      .select("id")
      .single(),
  );
  return { message: "Removed" };
});
