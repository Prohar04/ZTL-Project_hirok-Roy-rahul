import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { portalComment, portalSave, portalUpload, portalUploadDone } from "@/lib/questionnaires/portal";
import { MAX_UPLOAD_BYTES } from "@/lib/questionnaires/upload";

// No session: the link token in the body is the only capability, checked by the database on every call.
const base = { token: z.string().min(20).max(100), assignmentId: z.uuid() };
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), ...base, answers: z.record(z.uuid(), z.string().max(4000)), submit: z.boolean() }),
  z.object({ action: z.literal("comment"), ...base, questionId: z.uuid().nullable(), body: z.string().trim().min(1).max(4000) }),
  z.object({ action: z.literal("upload"), ...base, mime: z.string().max(120), size: z.number().int().positive().max(MAX_UPLOAD_BYTES, "Files are limited to 10 MB.") }),
  z.object({ action: z.literal("uploaded"), ...base, questionId: z.uuid().nullable(), path: z.string().max(300), fileName: z.string().min(1).max(200) }),
]);

export const POST = apiHandler(async (request: Request) => {
  const input = await parseJson(request, body);
  const { token, assignmentId } = input;
  if (input.action === "save") {
    await portalSave(token, assignmentId, input.answers, input.submit);
    return input.submit ? { message: "Submitted. Thank you." } : {};
  }
  if (input.action === "comment") {
    await portalComment(token, assignmentId, input.questionId, input.body);
    return { message: "Message sent." };
  }
  if (input.action === "upload") return portalUpload(token, assignmentId, input.mime);
  await portalUploadDone(token, assignmentId, input.questionId, input.path, input.fileName);
  return { message: "File received." };
});
