import "server-only";

import { randomUUID } from "node:crypto";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { enqueue } from "@/lib/jobs/run";
import { contractFieldKeys, contractFieldLabels } from "@/lib/seed/contract-keys";
import type { Ctx } from "@/lib/tenancy/context";

import { canonicalValue, verifyQuote } from "./cite";
import { obligationTask } from "./clauses";
import { syncContract } from "./sync";

export const contractMimes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
} as const;

function mimeOf(fileName: string) {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!(extension in contractMimes)) throw new ApiError(400, "invalid_type", "Upload a PDF, Word (.docx) or text file.");
  return { extension, contentType: contractMimes[extension as keyof typeof contractMimes] };
}

/** A one-time upload URL for a random path inside this workspace. The bucket enforces size and type. */
export async function grantContractUpload(ctx: Ctx, fileName: string) {
  const { extension, contentType } = mimeOf(fileName);
  const path = `${ctx.workspace.id}/contracts/${randomUUID()}.${extension}`;
  const { data, error } = await ctx.db.storage.from("documents").createSignedUploadUrl(path);
  if (error) console.error("Signed upload URL failed:", error.message);
  if (error) throw new ApiError(429, "upload_refused", "The upload could not start. The workspace file limit may be reached.");
  return { path, token: data.token, contentType };
}

type Register = {
  path: string; fileName: string;
  /** Set for an amendment to an existing contract. */
  contractId?: string | null; effectiveDate?: string | null;
  vendorId?: string | null; title?: string | null; type?: string | null; status?: string | null;
};

/** Records an uploaded file as a contract or an amendment and queues it for reading. */
export async function registerContractFile(ctx: Ctx, input: Register) {
  const ws = ctx.workspace.id;
  const folder = `${ws}/contracts`;
  if (!new RegExp(`^${folder}/[0-9a-f-]{36}\\.(pdf|docx|txt)$`).test(input.path)) throw new ApiError(400, "invalid_path", "Unknown upload.");
  const name = input.path.slice(folder.length + 1);
  const { data: files, error } = await ctx.db.storage.from("documents").list(folder, { search: name });
  // A storage outage must not read as a missing file.
  if (error) throw new Error(`Storage check failed: ${error.message}`);
  if (!files.some((f) => f.name === name)) throw new ApiError(400, "missing_file", "The file did not arrive. Upload it again.");
  const db = ctx.sys();
  const used = await must(db.from("contract_versions").select("id").eq("workspace_id", ws).eq("storage_path", input.path).limit(1));
  if (used.length) throw new ApiError(409, "duplicate", "That file is already recorded.");

  let contractId = input.contractId ?? null;
  let version = 1;
  if (contractId) {
    await must(db.from("contracts").select("id").eq("id", contractId).eq("workspace_id", ws).single());
    const latest = await must(db.from("contract_versions").select("version").eq("contract_id", contractId).eq("workspace_id", ws).order("version", { ascending: false }).limit(1));
    version = (latest[0]?.version ?? 0) + 1;
  } else {
    if (!input.vendorId || !input.title) throw new ApiError(400, "invalid_input", "Choose a vendor and give the contract a title.");
    await must(db.from("vendors").select("id").eq("id", input.vendorId).eq("workspace_id", ws).single());
    const contract = await must(db.from("contracts").insert({
      workspace_id: ws, vendor_id: input.vendorId, title: input.title, type: input.type ?? "other", status: input.status ?? "draft",
      currency: ctx.workspace.base_currency, owner_id: ctx.staff.id,
    }).select("id").single());
    contractId = contract.id;
  }

  const row = await must(db.from("contract_versions").insert({
    workspace_id: ws, contract_id: contractId, version, kind: input.contractId ? "amendment" : "original",
    effective_date: input.effectiveDate ?? null, file_name: input.fileName.slice(0, 200), storage_path: input.path, processing_status: "queued",
  }).select("id").single());
  await enqueue(ctx, "parse_document", { table: "contract_versions", id: row.id });
  return { contractId, versionId: row.id };
}

export async function retryExtraction(ctx: Ctx, versionId: string) {
  const db = ctx.sys();
  const version = await must(db.from("contract_versions").select("id, storage_path").eq("id", versionId).eq("workspace_id", ctx.workspace.id).single());
  if (!version.storage_path) throw new ApiError(400, "no_file", "This version has no stored file to read again.");
  await must(db.from("contract_versions").update({ processing_status: "queued", processing_error: null }).eq("id", version.id));
  // enqueue ignores an existing job, so it is reset first; the call then only starts the queue.
  await must(db.from("outbox_jobs").update({ status: "queued", attempts: 0, run_after: new Date().toISOString() }).eq("workspace_id", ctx.workspace.id).eq("dedupe_key", `parse:${version.id}`));
  await enqueue(ctx, "parse_document", { table: "contract_versions", id: version.id });
}

/** Empty rows for every field, for a scan or a failed read that a person types in. */
export async function startManualEntry(ctx: Ctx, versionId: string) {
  const db = ctx.sys();
  const version = await must(db.from("contract_versions").select("id, contract_id").eq("id", versionId).eq("workspace_id", ctx.workspace.id).single());
  await must(db.from("contract_fields").upsert(
    contractFieldKeys.map((key) => ({ workspace_id: ctx.workspace.id, contract_id: version.contract_id, version_id: version.id, key, label: contractFieldLabels[key], status: "not_found", extracted_by: "manual" })),
    { onConflict: "version_id,key", ignoreDuplicates: true },
  ));
}

type Verify = { confirm?: boolean; value?: string | null; page?: number | null; quote?: string | null };

/** A person confirms or corrects one extracted value. Only then does it stop being "unverified". */
export async function verifyField(ctx: Ctx, fieldId: string, input: Verify) {
  const db = ctx.sys();
  const field = await must(db.from("contract_fields").select("*, version:contract_versions!inner(pages)").eq("id", fieldId).eq("workspace_id", ctx.workspace.id).single());
  const stamp = { verified_by: ctx.staff.id, verified_at: new Date().toISOString() };
  let patch: Record<string, string | number | null>;
  if (input.confirm) {
    patch = { status: field.value === null ? "not_found" : "confirmed" };
  } else if (!input.value?.trim()) {
    patch = { status: "not_found", value: null, page: null, quote: null, confidence: null };
  } else {
    const value = canonicalValue(field.key, input.value);
    if (value === null) throw new ApiError(400, "invalid_value", "Use YYYY-MM-DD for dates, whole days for notice, a number for value, a three-letter currency, and yes or no for renewal.");
    patch = { status: value === field.value ? "confirmed" : "corrected", value };
    if (input.quote) {
      const cite = verifyQuote((field.version.pages ?? []) as string[], input.page, input.quote);
      if (!cite) throw new ApiError(400, "quote_not_found", "That quote is not on the page you gave.");
      Object.assign(patch, cite);
    }
  }
  await must(db.from("contract_fields").update({ ...patch, ...stamp }).eq("id", field.id));
  await syncContract(ctx, field.contract_id);
}

export async function updateObligation(ctx: Ctx, id: string, input: { status?: "open" | "done" | "waived"; ownerId?: string | null; dueDate?: string | null }) {
  const db = ctx.sys();
  const row = await must(db.from("obligations").update({
    ...(input.status ? { status: input.status } : {}),
    ...(input.ownerId ? { owner_id: input.ownerId } : {}),
    ...(input.dueDate ? { due_date: input.dueDate } : {}),
  }).eq("id", id).eq("workspace_id", ctx.workspace.id).select("*").single());
  await obligationTask(ctx, row);
  await must(db.from("tasks").update({
    assignee_id: row.owner_id,
    status: row.status === "open" ? "open" : row.status === "done" ? "done" : "cancelled",
    ...(row.due_date ? { due_date: row.due_date } : {}),
  }).eq("workspace_id", ctx.workspace.id).eq("dedupe_key", `obligation:${row.id}`));
}
