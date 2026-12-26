import "server-only";

import { after } from "next/server";

import { afterContractParsed } from "@/lib/contracts/extract";
import { must } from "@/lib/db";
import { extractPages } from "@/lib/documents/parse";
import { afterEvidenceParsed } from "@/lib/questionnaires/prefill";
import { rescoreVendor } from "@/lib/risk/rescore";
import type { Ctx } from "@/lib/tenancy/context";

type ParseJob = { table: "evidence_documents" | "contract_versions"; id: string };

async function parseDocument(ctx: Ctx, job: ParseJob) {
  const db = ctx.sys({ actor: "system" });
  const row = await must(db.from(job.table).select("*").eq("id", job.id).eq("workspace_id", ctx.workspace.id).single());
  if (!row.storage_path) return;
  await must(db.from(job.table).update({ processing_status: "processing", processing_error: null }).eq("id", job.id));
  try {
    const file = await must(db.storage.from("documents").download(row.storage_path));
    const pages = await extractPages(await file.arrayBuffer(), file.type.split(";")[0]);
    await must(db.from(job.table).update({ pages, processing_status: pages.length ? "ready" : "needs_ocr" }).eq("id", job.id));
    if (!pages.length) return;
    if (job.table === "evidence_documents") await afterEvidenceParsed(ctx, job.id);
    else await afterContractParsed(ctx, job.id);
  } catch (error) {
    const { error: statusError } = await db.from(job.table).update({ processing_status: "failed", processing_error: error instanceof Error ? error.message.slice(0, 300) : "Processing failed" }).eq("id", job.id);
    if (statusError) console.error("Could not mark the document as failed:", statusError.message);
    throw error;
  }
}

/** Runs a short batch of this workspace's queued jobs. Failures are recorded and retried up to three times. */
export async function drainJobs(ctx: Ctx, limit = 3) {
  const db = ctx.sys({ actor: "system" });
  const jobs = await must(db.rpc("claim_jobs", { p_workspace: ctx.workspace.id, p_limit: limit }));
  for (const job of jobs) {
    try {
      if (job.kind === "parse_document") await parseDocument(ctx, job.payload as ParseJob);
      await must(db.from("outbox_jobs").update({ status: "done", last_error: null }).eq("id", job.id));
    } catch (error) {
      console.error("Job failed:", job.kind, error);
      const { error: statusError } = await db.from("outbox_jobs").update({ status: "failed", last_error: String(error).slice(0, 500), run_after: new Date(Date.now() + 60_000).toISOString() }).eq("id", job.id);
      // Left "running", so claim_jobs picks it up again after five minutes.
      if (statusError) console.error("Could not record the job failure:", statusError.message);
    }
  }
  return jobs.length;
}

export async function enqueue(ctx: Ctx, kind: "parse_document", payload: ParseJob) {
  await must(ctx.sys().from("outbox_jobs").upsert(
    { workspace_id: ctx.workspace.id, kind, payload, dedupe_key: `parse:${payload.id}` },
    { onConflict: "workspace_id,dedupe_key", ignoreDuplicates: true },
  ));
  after(() => drainJobs(ctx));
}

/** Catch-up after a page load: date checks, stale scores and waiting jobs. All idempotent. */
export async function refreshWorkspace(ctx: Ctx) {
  const db = ctx.sys({ actor: "system" });
  await must(db.rpc("run_scheduled_checks", { p_workspace: ctx.workspace.id }));
  const stale = await must(db.from("vendors").select("id").eq("workspace_id", ctx.workspace.id).eq("needs_rescore", true).limit(10));
  for (const vendor of stale) await rescoreVendor(ctx, vendor.id, "Evidence or override expired");
  await drainJobs(ctx);
}
