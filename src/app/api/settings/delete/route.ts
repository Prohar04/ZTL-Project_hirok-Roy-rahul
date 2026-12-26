import { cookies } from "next/headers";
import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";
import { deleteMyData } from "@/lib/vendors/data";

export const maxDuration = 120;

const schema = z.object({ confirm: z.literal("DELETE", { error: "Type DELETE to confirm" }) });

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("data.export");
  await parseJson(request, schema);
  await deleteMyData(ctx);
  // The user no longer exists: drop the session cookies so the next visit starts a new one.
  const store = await cookies();
  for (const { name } of store.getAll())
    if (name.startsWith("sb-") || name === "vos_ws") store.delete(name);
  return { href: "/", reload: true, message: "Your data was deleted." };
});
