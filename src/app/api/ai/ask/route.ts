import { z } from "zod";

import { ask } from "@/lib/ai/orchestrator";
import { apiHandler, parseJson } from "@/lib/api/server";
import { rateLimit, requireContext } from "@/lib/tenancy/context";

export const maxDuration = 60;

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("ai.use");
  const { prompt, requestId } = await parseJson(request, z.object({ prompt: z.string().trim().min(3).max(2000), requestId: z.uuid() }));
  await rateLimit(ctx.sys(), `ask:${ctx.userId}`, 120, 3600);
  const taskId = await ask(ctx, prompt, requestId);
  return { href: `/app/command?task=${taskId}` };
});
