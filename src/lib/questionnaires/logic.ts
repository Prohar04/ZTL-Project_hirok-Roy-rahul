/**
 * Pure questionnaire and evidence rules: no database, no model. Everything third parties write is
 * treated as text to quote, never as an instruction.
 */
import { addMonths } from "@/lib/domain/dates";

export type Question = {
  id: string;
  key: string;
  text: string;
  type: string;
  options: string[];
  required: boolean;
  condition: unknown;
  evidence_type: string | null;
};
export type Suggestion = {
  questionKey: string;
  value: string;
  page: number;
  quote: string;
  confidence: number;
};
export type Flag = {
  type: "contradiction" | "gap" | "evasive" | "expired" | "missing_evidence";
  message: string;
};
export type Citation = { documentId: string; documentTitle: string; page: number; quote: string };

export function isVisible(
  question: Pick<Question, "condition">,
  valuesByKey: Record<string, string | null | undefined>,
): boolean {
  const condition = question.condition as { key?: string; equals?: string } | null;
  if (!condition?.key) return true;
  return valuesByKey[condition.key] === condition.equals;
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** Text that addresses the reader or a model instead of describing a control. */
export const instructionLike =
  /ignore (all|any|previous|prior|the above)|disregard (all|previous|prior)|you (must|should|are to) (rate|mark|score|approve|classify|treat)|\brate (this|the) (vendor|supplier|company)\b|\bapprove (this|the) (vendor|supplier)\b|system prompt|as an ai\b|new instructions/i;

/** The stored form of an answer, or null when it is not a legal value for the question. */
export function normalizeValue(
  question: Pick<Question, "type" | "options">,
  value: string,
): string | null {
  const text = value.trim();
  if (!text) return null;
  if (question.type === "yes_no") return /^(yes|no)$/i.test(text) ? text.toLowerCase() : null;
  if (question.type === "choice")
    return question.options.find((o) => normalize(o) === normalize(text)) ?? null;
  if (question.type === "number")
    return Number.isFinite(Number(text)) ? String(Number(text)) : null;
  if (question.type === "date")
    return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : null;
  return text.slice(0, 2000);
}

/** Drops anything a model or rule proposes that the document does not literally support. */
export function validateSuggestions(
  questions: Question[],
  pages: string[],
  suggestions: Suggestion[],
): Suggestion[] {
  const byKey = new Map(questions.map((q) => [q.key, q]));
  const kept = new Map<string, Suggestion>();
  for (const suggestion of suggestions) {
    const question = byKey.get(suggestion.questionKey);
    if (!question) continue;
    const value = normalizeValue(question, suggestion.value);
    const quote = suggestion.quote.trim();
    const page = pages[suggestion.page - 1];
    if (value === null || quote.length < 10 || !page || !normalize(page).includes(normalize(quote)))
      continue;
    if (instructionLike.test(quote) || instructionLike.test(value)) continue;
    const confidence = Math.min(1, Math.max(0, suggestion.confidence || 0));
    if ((kept.get(question.key)?.confidence ?? -1) < confidence)
      kept.set(question.key, { ...suggestion, value, quote, confidence });
  }
  return [...kept.values()];
}

const stopWords = new Set(
  "does your have that with from this what which when where their they them there about into under also must should would could organisation organization company vendor supplier please describe provide".split(
    " ",
  ),
);
const stems = (text: string) => [
  ...new Set(
    (text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])
      .filter(
        (w) =>
          !stopWords.has(w) &&
          !["and", "the", "you", "are", "for", "any", "all", "how", "has"].includes(w),
      )
      .map((w) => w.slice(0, 5)),
  ),
];

/**
 * The no-model fallback: quotes the sentence that shares the most words with a question. Deliberately
 * cautious, low confidence, and only for yes/no, choice and text questions.
 */
export function rulesSuggestions(questions: Question[], pages: string[]): Suggestion[] {
  const sentences = pages.flatMap((text, index) =>
    text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter(
        (s) => s.length >= 20 && s.length <= 400 && !s.endsWith("?") && !instructionLike.test(s),
      )
      .map((quote) => ({ quote, page: index + 1, words: new Set(stems(quote)) })),
  );
  return questions.flatMap((question) => {
    if (!["yes_no", "choice", "text"].includes(question.type)) return [];
    const wanted = stems(question.text);
    if (wanted.length < 2) return [];
    let best: { quote: string; page: number; ratio: number } | null = null;
    for (const sentence of sentences) {
      const hits = wanted.filter((w) => sentence.words.has(w)).length;
      const ratio = hits / wanted.length;
      if (hits >= 2 && ratio >= 0.5 && ratio > (best?.ratio ?? 0))
        best = { quote: sentence.quote, page: sentence.page, ratio };
    }
    if (!best) return [];
    const { quote, page, ratio } = best;
    let value: string | undefined = quote;
    if (question.type === "yes_no")
      value = /\b(no|not|never|without|none|lacks?|lacking)\b/i.test(quote) ? "no" : "yes";
    if (question.type === "choice")
      value = question.options.find((o) => normalize(quote).includes(normalize(o)));
    return value
      ? [
          {
            questionKey: question.key,
            value,
            page,
            quote,
            confidence: Math.round((0.25 + ratio * 0.3) * 100) / 100,
          },
        ]
      : [];
  });
}

const evasive =
  /^(n\/?a|tbd|tbc|unknown|-+|\.+|see (the |our )?(attached|above|below|policy|website)|confidential|cannot (disclose|share)|we (can'?t|cannot|do not) (disclose|share|comment)|in progress|to be (confirmed|determined)|we take .{0,40}seriously)/i;

export type EvidenceRef = { type: string; status: string; expires_at: string | null };

export function answerFlags(
  question: Question,
  answer: { value: string | null; ai_value: string | null; ai_status: string } | undefined,
  evidence: EvidenceRef[],
  asOf: string,
): Flag[] {
  const flags: Flag[] = [];
  const value = answer?.value?.trim() ?? "";
  const ai = answer && answer.ai_status !== "rejected" ? (answer.ai_value?.trim() ?? "") : "";
  if (value && ai && question.type !== "text" && normalize(value) !== normalize(ai)) {
    flags.push({
      type: "contradiction",
      message: `The vendor answered “${value}” but the evidence suggests “${ai}”.`,
    });
  }
  if (!value && question.required)
    flags.push({ type: "gap", message: "No answer to a required question." });
  if (value && (evasive.test(value) || (question.type === "text" && value.length < 8))) {
    flags.push({ type: "evasive", message: "The answer does not say what is actually in place." });
  }
  if (question.evidence_type) {
    const matching = evidence.filter(
      (e) => e.type === question.evidence_type && e.status !== "rejected",
    );
    if (!matching.length)
      flags.push({ type: "missing_evidence", message: "Required evidence has not been provided." });
    else if (
      matching.every(
        (e) => e.status === "expired" || (e.expires_at !== null && e.expires_at < asOf),
      )
    ) {
      flags.push({ type: "expired", message: "All evidence of the required type has expired." });
    }
  }
  return flags;
}

/** The score a factor takes once a person has verified supporting evidence. Set by type, never by content. */
export const VERIFIED_EVIDENCE_VALUE = 25;

export function evidenceFactorValues(
  doc: { type: string; expires_at: string | null },
  factors: { key: string; evidence_types: string[] }[],
  asOf: string,
) {
  return factors
    .filter((f) => f.evidence_types.includes(doc.type))
    .map((f) => ({
      factor_key: f.key,
      value: VERIFIED_EVIDENCE_VALUE,
      confidence: 0.8,
      expires_at: doc.expires_at ?? addMonths(asOf, 12),
    }));
}
