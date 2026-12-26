import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { anonymousClient } from "@/lib/supabase/anonymous";

import { extensions } from "./upload";

/** Everything a vendor may see, as returned by the portal_view SQL function. */
export type PortalData = {
  vendor: string;
  buyer: string;
  expires_at: string;
  assignments: {
    id: string;
    title: string;
    status: string;
    due_date: string | null;
    questions: {
      id: string; key: string; section: string; text: string; type: string; options: string[]; required: boolean;
      condition: { key: string; equals: string } | null; evidence_type: string | null; value: string | null;
    }[];
    comments: { id: string; question_id: string | null; author_kind: string; author_name: string; body: string; created_at: string }[];
    files: { id: string; title: string; question_id: string | null; processing_status: string; created_at: string }[];
  }[];
};

// The token goes to the database as a parameter and is never logged.
export async function portalView(token: string): Promise<PortalData> {
  return (await must(anonymousClient().rpc("portal_view", { p_token: token }))) as unknown as PortalData;
}

/** must() treats an empty result as fine, so void functions need no data. */
export async function portalSave(token: string, assignment: string, answers: Record<string, string>, submit: boolean) {
  await must(anonymousClient().rpc("portal_save", { p_token: token, p_assignment: assignment, p_answers: answers, p_submit: submit }));
}

export async function portalComment(token: string, assignment: string, question: string | null, body: string) {
  // The SQL argument is nullable; the generated type is not.
  await must(anonymousClient().rpc("portal_comment", { p_token: token, p_assignment: assignment, p_question: question as string, p_body: body }));
}

export async function portalUpload(token: string, assignment: string, mime: string) {
  const extension = extensions[mime];
  if (!extension) throw new ApiError(400, "file_type", "Upload a PDF, Word (.docx), text, PNG or JPEG file.");
  const db = anonymousClient();
  const path = await must(db.rpc("portal_upload_path", { p_token: token, p_assignment: assignment, p_extension: extension }));
  const { data, error } = await db.storage.from("documents").createSignedUploadUrl(path);
  if (error) {
    console.error("Portal upload refused:", error.message);
    throw new ApiError(400, "upload_refused", "The upload was refused. Please try again.");
  }
  return { path, signedUrl: data.signedUrl };
}

export async function portalUploadDone(token: string, assignment: string, question: string | null, path: string, fileName: string) {
  await must(anonymousClient().rpc("portal_upload_done", { p_token: token, p_assignment: assignment, p_question: question as string, p_path: path, p_file_name: fileName }));
}
