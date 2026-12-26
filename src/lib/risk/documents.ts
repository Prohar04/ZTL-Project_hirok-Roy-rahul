import "server-only";

import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";

import type { Page } from "./pure";

/** A vendor's readable, still-current evidence. Expired and rejected files support nothing new. */
export async function evidencePages(ctx: Ctx, vendorId: string): Promise<Page[]> {
  const rows = await must(
    ctx.sys().from("evidence_documents").select("id, type, title, pages")
      .eq("workspace_id", ctx.workspace.id).eq("vendor_id", vendorId).eq("processing_status", "ready").in("status", ["valid", "pending_review"]),
  );
  return rows.map((row) => ({ documentId: row.id, type: row.type, title: row.title, pages: Array.isArray(row.pages) ? row.pages.map(String) : [] }));
}
