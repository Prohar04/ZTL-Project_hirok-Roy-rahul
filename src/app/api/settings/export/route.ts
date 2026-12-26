import { apiHandler } from "@/lib/api/server";
import { rateLimit, requireContext } from "@/lib/tenancy/context";
import { exportStream } from "@/lib/vendors/data";

export const maxDuration = 120;

/** Streamed, so a large workspace is not limited by the response size cap. Opened by a plain link. */
export const GET = apiHandler(async () => {
  const ctx = await requireContext("data.export");
  await rateLimit(ctx.sys(), `export:${ctx.userId}`, 5, 3600);
  return new Response(exportStream(ctx), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="vendoros-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
