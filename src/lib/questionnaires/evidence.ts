import "server-only";

import { randomUUID } from "node:crypto";

import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { enqueue } from "@/lib/jobs/run";
import { rescoreVendor } from "@/lib/risk/rescore";
import { rateLimit, type Ctx } from "@/lib/tenancy/context";

import { evidenceFactorValues } from "./logic";
import { evidenceTypes, extensions, MAX_UPLOAD_BYTES } from "./upload";

const date = z.iso.date().nullish().transform((v) => v || null);
const text = z.string().trim().max(200).nullish().transform((v) => v || null);

export const evidenceDetails = z.object({ title: z.string().trim().min(2).max(200), type: z.enum(evidenceTypes), issuer: text, validFrom: date, expiresAt: date });
export const uploadRequest = z.object({ mime: z.string(), size: z.number().int().positive().max(MAX_UPLOAD_BYTES, "Files are limited to 10 MB.") });

/** Malware scanning hook. No scanner is connected, and the interface says so. */
function scanUpload(): "not_scanned" | "clean" | "infected" {
  return "not_scanned";
}

/** A one-time URL the browser uploads to, so file bytes never pass through a function. */
export async function createUpload(ctx: Ctx, input: z.infer<typeof uploadRequest>) {
  const extension = extensions[input.mime];
  if (!extension) throw new ApiError(400, "file_type", "Upload a PDF, Word (.docx), text, PNG or JPEG file.");
  const db = ctx.sys();
  await rateLimit(db, `upload:${ctx.userId}`, 20, 3600);
  const path = `${ctx.workspace.id}/evidence/${randomUUID()}.${extension}`;
  const { data, error } = await db.storage.from("documents").createSignedUploadUrl(path);
  if (error) {
    console.error("Signed upload refused:", error.message);
    throw new ApiError(429, "upload_refused", "The upload was refused. The workspace may have reached its 40 file limit.");
  }
  return { path, signedUrl: data.signedUrl };
}

export async function registerUpload(ctx: Ctx, input: z.infer<typeof evidenceDetails> & { vendorId: string; path: string; fileName: string }) {
  const db = ctx.sys();
  const ws = ctx.workspace.id;
  if (!new RegExp(`^${ws}/evidence/[0-9a-f-]{36}\\.[a-z]+$`).test(input.path)) throw new ApiError(400, "path", "Unknown upload.");
  await must(db.from("vendors").select("id").eq("workspace_id", ws).eq("id", input.vendorId).single());
  const { data: info, error } = await db.storage.from("documents").info(input.path);
  if (error) throw new ApiError(400, "missing_file", "The file did not arrive. Upload it again.");
  const mime = info.contentType?.split(";")[0] ?? "";
  if (!extensions[mime] || (info.size ?? 0) > MAX_UPLOAD_BYTES) throw new ApiError(400, "file_type", "That file type or size is not allowed.");
  const used = await must(db.from("evidence_documents").select("id").eq("workspace_id", ws).eq("storage_path", input.path));
  if (used.length) throw new ApiError(409, "duplicate", "That upload is already in the library.");

  const document = await must(db.from("evidence_documents").insert({
    workspace_id: ws, vendor_id: input.vendorId, title: input.title, type: input.type, issuer: input.issuer,
    valid_from: input.validFrom, expires_at: input.expiresAt, storage_path: input.path, file_name: input.fileName.slice(0, 200),
    mime_type: mime, size_bytes: info.size, processing_status: "queued", scan_status: scanUpload(), uploaded_by: "staff",
  }).select("id").single());
  await enqueue(ctx, "parse_document", { table: "evidence_documents", id: document.id });
  return document.id;
}

export async function retryProcessing(ctx: Ctx, id: string) {
  const db = ctx.sys();
  const document = await must(db.from("evidence_documents").select("storage_path, processing_status").eq("workspace_id", ctx.workspace.id).eq("id", id).single());
  if (!document.storage_path) throw new ApiError(400, "no_file", "There is no file to process.");
  if (document.processing_status === "processing") throw new ApiError(409, "busy", "This document is already being processed.");
  await must(db.from("evidence_documents").update({ processing_status: "queued", processing_error: null }).eq("workspace_id", ctx.workspace.id).eq("id", id));
  // Reset a spent job; enqueue creates one if there is none and starts the run.
  await must(db.from("outbox_jobs").update({ status: "queued", attempts: 0, run_after: new Date().toISOString() })
    .eq("workspace_id", ctx.workspace.id).eq("dedupe_key", `parse:${id}`));
  await enqueue(ctx, "parse_document", { table: "evidence_documents", id });
}

/** A person vouches for the document. Only then does it count towards the vendor's score. */
export async function verifyEvidence(ctx: Ctx, id: string, input: z.infer<typeof evidenceDetails>) {
  const asOf = today(ctx.workspace.timezone);
  if (input.expiresAt && input.expiresAt < asOf) throw new ApiError(400, "expired", "This document has already expired. Request a current one.");
  const db = ctx.sys({ reason: `Evidence verified: ${input.title}` });
  const ws = ctx.workspace.id;
  const document = await must(db.from("evidence_documents").update({
    status: "valid", title: input.title, type: input.type, issuer: input.issuer, valid_from: input.validFrom, expires_at: input.expiresAt,
  }).eq("workspace_id", ws).eq("id", id).select("vendor_id").single());

  await must(db.from("risk_factor_values").update({ status: "rejected" }).eq("workspace_id", ws).eq("evidence_id", id));
  const models = await must(db.from("risk_models").select("factors:risk_model_factors(key, evidence_types)").eq("workspace_id", ws).eq("active", true));
  const values = evidenceFactorValues({ type: input.type, expires_at: input.expiresAt }, models[0]?.factors ?? [], asOf);
  if (values.length) {
    await must(db.from("risk_factor_values").insert(values.map((value) => ({
      ...value, workspace_id: ws, vendor_id: document.vendor_id, evidence_id: id, source: `Verified evidence: ${input.title}`,
      proposed_by: "human", status: "accepted", observed_at: new Date().toISOString(),
    }))));
  }
  if (models.length) await rescoreVendor(ctx, document.vendor_id, `Evidence verified: ${input.title}`);
  return values.length;
}

export async function rejectEvidence(ctx: Ctx, id: string) {
  const db = ctx.sys({ reason: "Evidence rejected" });
  const ws = ctx.workspace.id;
  const document = await must(db.from("evidence_documents").update({ status: "rejected" }).eq("workspace_id", ws).eq("id", id).select("vendor_id, title").single());
  const dropped = await must(db.from("risk_factor_values").update({ status: "rejected" }).eq("workspace_id", ws).eq("evidence_id", id).select("id"));
  if (dropped.length) await rescoreVendor(ctx, document.vendor_id, `Evidence rejected: ${document.title}`);
}

/** Short-lived link, signed as the acting role so hidden documents stay hidden. */
export async function downloadUrl(ctx: Ctx, id: string) {
  const document = await must(ctx.db.from("evidence_documents").select("storage_path, file_name").eq("workspace_id", ctx.workspace.id).eq("id", id).single());
  if (!document.storage_path) throw new ApiError(404, "no_file", "This demonstration record has text only, no file.");
  const { data, error } = await ctx.db.storage.from("documents").createSignedUrl(document.storage_path, 60, { download: document.file_name ?? true });
  if (error) throw new ApiError(404, "no_file", "The file is not available.");
  return data.signedUrl;
}
