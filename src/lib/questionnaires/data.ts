import "server-only";

import { must } from "@/lib/db";
import type { Db } from "@/lib/supabase/server";

/** An assignment with everything review, flags and prefill need. 404s when `db` cannot see it. */
export async function loadAssignment(db: Db, workspaceId: string, id: string) {
  const assignment = await must(
    db.from("questionnaire_assignments").select("*, vendor:vendors(name)").eq("workspace_id", workspaceId).eq("id", id).single(),
  );
  const [questions, answers, evidence] = await Promise.all([
    must(db.from("questions").select("*").eq("workspace_id", workspaceId).eq("version_id", assignment.version_id).order("position")),
    must(db.from("answers").select("*").eq("workspace_id", workspaceId).eq("assignment_id", id)),
    must(db.from("evidence_documents").select("id, title, type, status, expires_at, processing_status, uploaded_by, assignment_id, question_id, created_at")
      .eq("workspace_id", workspaceId).eq("vendor_id", assignment.vendor_id).order("created_at", { ascending: false })),
  ]);
  return { assignment, questions, answers, evidence };
}
