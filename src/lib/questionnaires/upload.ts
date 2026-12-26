/** Upload limits shared by the browser forms and the server. The storage bucket enforces them too. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const extensions: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
  "image/png": "png",
  "image/jpeg": "jpg",
};

export const acceptAttribute = ".pdf,.docx,.txt,.png,.jpg,.jpeg";

export const evidenceTypes = [
  "soc2_report", "iso27001_certificate", "pentest_report", "insurance_certificate", "dpa", "privacy_policy",
  "continuity_plan", "financial_statement", "esg_report", "access_removal", "data_return", "other",
] as const;

/** PUTs a file to a signed Storage URL. */
export async function putFile(signedUrl: string, file: File) {
  const response = await fetch(signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!response.ok) throw new Error("The file could not be uploaded. Check its type and size, then try again.");
}
