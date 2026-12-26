/** Deterministic risk helpers with no server dependencies, shared by the server, the browser and tests. */
import type { BreakdownRow } from "@/lib/domain/scoring";

export const domains = ["security", "privacy", "financial", "resilience", "compliance", "sanctions", "esg", "concentration"] as const;
export const severities = ["low", "medium", "high", "critical"] as const;

const collapse = (text: string) => text.replace(/\s+/g, " ").trim();

/** A citation counts only when the quote really is on that page (whitespace aside). */
export function quoteOnPage(pages: unknown, page: number, quote: string): boolean {
  const text = Array.isArray(pages) ? pages[page - 1] : undefined;
  const needle = collapse(quote);
  return typeof text === "string" && needle.length >= 12 && collapse(text).includes(needle);
}

export const residualRisk = (inherent: number, effectiveness: number) => Math.round((inherent * (100 - effectiveness)) / 100);

/** What moved between two score history entries. */
export function scoreChanges(previous: BreakdownRow[], next: BreakdownRow[]): string[] {
  const before = new Map(previous.map((row) => [row.key, row]));
  return next.flatMap((row) => {
    const old = before.get(row.key);
    if (!old) return [`${row.label}: added at ${row.value}`];
    if (old.value !== row.value) return [`${row.label}: ${old.value} → ${row.value}${row.status === "known" ? "" : ` (${row.status})`}`];
    return old.status !== row.status ? [`${row.label}: now ${row.status}`] : [];
  });
}

export type Page = { documentId: string; type: string; title: string; pages: string[] };

const concern = /\b(exceptions? (were |was )?(noted|identified)|deviation|not (been )?(tested|encrypted|performed|enforced|reviewed|remediated)|did not operate|no multi-?factor|without multi-?factor|overdue)\b/i;
const negated = /\bno (exceptions?|deviations?)\b/i;

/** The rules engine's findings: sentences in evidence that report a control problem, quoted as written. */
export function ruleFindings(documents: Page[]) {
  return documents
    .flatMap((doc) =>
      doc.pages.flatMap((text, index) =>
        text
          .split(/(?<=[.!?])\s+/)
          .filter((sentence) => concern.test(sentence) && !negated.test(sentence))
          .map((sentence) => ({
            title: `Control concern in ${doc.title}`.slice(0, 160),
            description: collapse(sentence),
            domain: "security" as (typeof domains)[number],
            severity: "medium" as (typeof severities)[number],
            documentId: doc.documentId,
            page: index + 1,
            quote: sentence.trim(),
            confidence: 0.5,
          })),
      ),
    )
    .slice(0, 5);
}

const evidenceFactors: Record<string, [factor: string, value: number][]> = {
  soc2_report: [["security_controls", 30], ["compliance_posture", 30]],
  iso27001_certificate: [["security_controls", 30], ["compliance_posture", 30]],
  pentest_report: [["security_controls", 35]],
  dpa: [["privacy_controls", 35]],
  privacy_policy: [["privacy_controls", 45]],
  continuity_plan: [["operational_resilience", 30]],
  financial_statement: [["financial_health", 30]],
  esg_report: [["esg_practices", 35]],
  insurance_certificate: [["compliance_posture", 40]],
};

export type Proposal = { factor_key: string; value: number; confidence: number; documentId: string | null; source: string };

/** The rules engine's factor proposals from what is on file. A reviewer accepts or rejects each one. */
export function ruleProposals(input: { documents: Page[]; openIncidents: number; singleSource: boolean; financialSignal: { riskValue: number; summary: string } }) {
  const proposals: Proposal[] = [];
  const add = (proposal: Proposal) => {
    const existing = proposals.find((p) => p.factor_key === proposal.factor_key);
    // Several signals for one factor: the worst one wins.
    if (!existing) proposals.push(proposal);
    else if (proposal.value > existing.value) Object.assign(existing, proposal);
  };
  for (const doc of input.documents) {
    const concerned = ruleFindings([doc]).length > 0;
    for (const [factor_key, value] of evidenceFactors[doc.type] ?? []) {
      add({ factor_key, value: concerned ? value + 30 : value, confidence: 0.6, documentId: doc.documentId, source: `${doc.title}${concerned ? " (reports exceptions)" : ""}` });
    }
  }
  if (input.openIncidents) add({ factor_key: "incident_history", value: Math.min(90, 30 + 25 * input.openIncidents), confidence: 0.8, documentId: null, source: `${input.openIncidents} open incident(s)` });
  if (input.singleSource) add({ factor_key: "concentration", value: 80, confidence: 0.8, documentId: null, source: "Single-source supplier" });
  if (!input.documents.some((d) => d.type === "financial_statement")) {
    add({ factor_key: "financial_health", value: input.financialSignal.riskValue, confidence: 0.4, documentId: null, source: input.financialSignal.summary });
  }
  return proposals;
}
