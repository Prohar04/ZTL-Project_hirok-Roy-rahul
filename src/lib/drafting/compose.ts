import { draftKindLabels, type DraftKind } from "./kinds";

/** One checkable statement from a workspace record. Drafts cite it as [n]. */
export type Fact = { section: string; label: string; text: string; href: string };

const opening: Record<DraftKind, (subject: string) => string> = {
  remediation_request: (s) => `To ${s},\n\nOur review recorded the open items below. Please reply with your remediation plan, an owner and a target date for each.`,
  renegotiation_brief: (s) => `Internal brief for renegotiating with ${s}. Points to raise are listed with their sources.`,
  renewal_notice: (s) => `To ${s},\n\nThis is notice that we intend to renew the agreement described below. Please confirm the terms for the next period in writing.`,
  termination_notice: (s) => `To ${s},\n\nThis is notice that we will not continue the agreement described below beyond the date stated. Please confirm receipt and set out how access will be removed and our data returned or deleted.`,
  vendor_comparison: (s) => `Comparison of ${s}, built from recorded assessments, performance and commercial data.`,
  board_report: (s) => `Third-party risk position of ${s}. Figures are counts and values recorded in the workspace on the date of this draft.`,
  audit_pack: (s) => `Audit pack for ${s}: the recorded lifecycle, assessments, approvals, evidence and open items.`,
};

/** The deterministic draft, used as is when no model is available. */
export function composeDraft(kind: DraftKind, subject: string, facts: Fact[], instructions?: string) {
  const sections = [...new Set(facts.map((f) => f.section))].map(
    (section) => `## ${section}\n${facts.flatMap((f, i) => (f.section === section ? [`- ${f.text} [${i + 1}]`] : [])).join("\n")}`,
  );
  const body = [
    opening[kind](subject),
    ...(sections.length ? sections : ["No matching records were found."]),
    ...(instructions ? [`## Reviewer instructions to address\n${instructions}`] : []),
    ...(kind === "renewal_notice" || kind === "termination_notice" ? ["This draft is not legal advice. Have it reviewed against the contract before it is used."] : []),
  ].join("\n\n");
  return { title: `${draftKindLabels[kind]}: ${subject}`.slice(0, 200), body };
}

/** A model draft passes only if every [n] it cites exists and it cites at least one fact when there are facts. */
export function citationsValid(body: string, factCount: number): boolean {
  const cited = [...body.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)].flatMap((m) => m[1].split(",").map(Number));
  return cited.every((n) => n >= 1 && n <= factCount) && (factCount === 0 || cited.length > 0);
}

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A standalone printable page. Everything from the database is escaped. */
export function draftHtml(draft: { title: string; body: string; citations: { n: number; label: string }[]; footer: string }) {
  const content = draft.body.split(/\n{2,}/).map((block) => {
    const [first, ...rest] = block.split("\n");
    const heading = first.startsWith("## ") ? `<h2>${escape(first.slice(3))}</h2>` : "";
    const lines = heading ? rest : [first, ...rest];
    if (!lines.length) return heading;
    return lines.every((l) => l.startsWith("- "))
      ? `${heading}<ul>${lines.map((l) => `<li>${escape(l.slice(2))}</li>`).join("")}</ul>`
      : `${heading}<p>${lines.map(escape).join("<br>")}</p>`;
  }).join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(draft.title)}</title>
<style>body{font:15px/1.55 Georgia,serif;max-width:44rem;margin:2rem auto;padding:0 1rem;color:#111}h1{font-size:1.5rem}h2{font-size:1.1rem;margin-top:1.5rem}footer{border-top:1px solid #999;margin-top:2rem;font-size:.8rem}@media print{body{margin:0}}</style></head>
<body><h1>${escape(draft.title)}</h1>${content}
<footer><h2>Sources</h2><ol>${draft.citations.map((c) => `<li value="${Number(c.n)}">${escape(c.label)}</li>`).join("")}</ol><p>${escape(draft.footer)}</p></footer></body></html>`;
}
