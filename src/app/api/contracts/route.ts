import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { registerContractFile } from "@/lib/contracts/service";
import { requireContext } from "@/lib/tenancy/context";

// Reading the file runs after the response, inside this limit.
export const maxDuration = 120;

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("contract.manage");
  const input = await parseJson(request, z.object({
    path: z.string().max(300),
    fileName: z.string().min(1).max(200),
    contractId: z.uuid().nullish(),
    effectiveDate: z.iso.date().nullish(),
    vendorId: z.uuid().nullish(),
    title: z.string().trim().max(200).nullish(),
    type: z.enum(["msa", "sow", "saas", "dpa", "nda", "other"]).nullish(),
    status: z.enum(["draft", "active"]).nullish(),
  }));
  const { contractId } = await registerContractFile(ctx, input);
  return { href: `/app/contracts/${contractId}`, message: "Uploaded. Reading the document now." };
});
