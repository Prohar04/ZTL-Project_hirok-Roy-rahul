import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { draftHtml } from "@/lib/drafting/compose";
import { requireContext } from "@/lib/tenancy/context";

/** Printable page of an approved draft. Export counts as leaving the platform, so approval comes first. */
export const GET = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("draft.create");
  const id = z.uuid().parse((await params).id);
  const draft = await must(ctx.db.from("drafts").select("*").eq("id", id).eq("workspace_id", ctx.workspace.id).single());
  if (draft.status !== "approved" && draft.status !== "sent_simulated") throw new ApiError(409, "not_approved", "This draft must be approved before it can be exported.");
  const html = draftHtml({
    title: draft.title,
    body: draft.body,
    citations: (draft.citations as { n?: number; label: string }[]).map((c, i) => ({ n: c.n ?? i + 1, label: c.label })),
    footer: `${ctx.workspace.name}. Exported ${formatDate(new Date().toISOString(), ctx.workspace.timezone)}. ${draft.ai_generated ? "Drafted with AI and approved by a person." : "Assembled from workspace records and approved by a person."}`,
  });
  const download = new URL(request.url).searchParams.has("download");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      ...(download ? { "Content-Disposition": `attachment; filename="${draft.kind}-${id.slice(0, 8)}.html"` } : {}),
    },
  });
});
