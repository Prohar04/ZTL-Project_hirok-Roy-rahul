import { apiHandler, parseJson } from "@/lib/api/server";
import { rateLimit, requireContext } from "@/lib/tenancy/context";
import { submitIntake } from "@/lib/vendors/intake";
import { intakeSchema } from "@/lib/vendors/schema";

export const maxDuration = 60;

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("intake.create");
  await rateLimit(ctx.sys(), `intake:${ctx.userId}`, 30, 3600);
  return submitIntake(ctx, await parseJson(request, intakeSchema));
});
