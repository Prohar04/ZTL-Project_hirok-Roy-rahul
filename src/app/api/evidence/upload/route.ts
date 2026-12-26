import { apiHandler, parseJson } from "@/lib/api/server";
import { createUpload, uploadRequest } from "@/lib/questionnaires/evidence";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("evidence.manage");
  return createUpload(ctx, await parseJson(request, uploadRequest));
});
