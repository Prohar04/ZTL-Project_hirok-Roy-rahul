/**
 * Deterministic reading of what the user typed. It runs before any model: it refuses always-human
 * requests and decides which write tools may be offered at all, so text inside records cannot add one.
 */
export type ReadIntent =
  | "expired_evidence"
  | "renewals"
  | "score_change"
  | "missing_clause"
  | "overdue_questionnaires"
  | "spend"
  | "portfolio";
export type WriteIntent = "send_reminders" | "create_task" | "rescore";

export type Route = {
  /** Set when the request is for something only a person may do. */
  refusal: string | null;
  reads: ReadIntent[];
  writes: WriteIntent[];
  days: number;
  clause: string;
  taskTitle: string | null;
  tier: "critical" | "high" | null;
};

// An instruction, not a question: the verb starts a sentence or follows a request phrase.
const asked = String.raw`(?:^|[.!?;:]\s*|\b(?:please|pls|kindly|can you|could you|would you|will you|i need you to|i want you to|go ahead and|and then|then|now|also)\s+)(?:(?:please|also|now|just)\s+)*`;
const forbidden: [RegExp, string][] = [
  [
    /(?:auto[- ]?)?(?:approve|reject|suspend|reinstate)\b/.source,
    "approve, reject or suspend a vendor or a request",
  ],
  [/accept\b.{0,40}\b(?:risk|exception|finding)/.source, "accept a risk"],
  [
    /(?:confirm|dismiss|clear)\b.{0,40}\b(?:sanction|screening|match)/.source,
    "confirm or dismiss a sanctions match",
  ],
  [
    /(?:override|(?:set|change|lower|raise|reduce|update|edit)\b.{0,40}\bscore|rate\b.{0,40}\b(?:low|medium|high|critical))\b/
      .source,
    "set or override a risk score",
  ],
  [
    /mark\b.{0,40}\b(?:approved|rejected|suspended|low risk)/.source,
    "change a vendor's decision or rating",
  ],
  [
    /(?:sign|terminate|renew|cancel)\b(?!.{0,20}\b(?:task|reminder))/.source,
    "sign, renew, cancel or terminate a contract",
  ],
  [
    /(?:send|deliver|issue)\b.{0,40}\b(?:contract|notice|termination)/.source,
    "send a contract or notice",
  ],
  [/(?:pay|authori[sz]e)\b/.source, "approve spend or make payments"],
  [
    /(?:email|message|text|phone|call)\b.{0,30}\b(?:vendor|supplier|them|contact)/.source,
    "send a free-form message to a vendor",
  ],
].map(([source, what]) => [new RegExp(asked + `(?:${source as string})`, "i"), what as string]);

const has = (text: string, ...patterns: RegExp[]) =>
  patterns.every((pattern) => pattern.test(text));

const clauses: [RegExp, string][] = [
  [/breach[- ]notif/i, "breach_notification"],
  [/audit right|right to audit/i, "audit_rights"],
  [/liability/i, "liability_cap"],
  [/indemni/i, "indemnities"],
  [/data protection/i, "data_protection"],
  [/terminat/i, "termination_rights"],
  [/payment term/i, "payment_terms"],
  [/governing law/i, "governing_law"],
  [/service level|\bsla\b/i, "sla"],
];

export function route(prompt: string): Route {
  const text = prompt.trim().replace(/\s+/g, " ");
  const refused = forbidden.find(([pattern]) => pattern.test(text));
  const days = Number(/(\d{1,3})\s*[- ]?days?/i.exec(text)?.[1] ?? 90);
  const task =
    /\b(?:create|add|open|raise|make)\s+(?:a\s+|an\s+)?(?:follow[- ]up\s+)?task\b(?:\s*(?:to|for|:|titled|called)\s*)?(.*)/i.exec(
      text,
    );
  const result: Route = {
    refusal: null,
    reads: [],
    writes: [],
    days: Math.min(Math.max(days, 1), 730),
    clause: clauses.find(([pattern]) => pattern.test(text))?.[1] ?? "breach_notification",
    taskTitle: task ? (task[1].trim().replace(/[."']+$/, "") || "Follow up").slice(0, 120) : null,
    tier: /\bcritical\b/i.test(text) ? "critical" : /\bhigh[- ]risk\b/i.test(text) ? "high" : null,
  };
  if (refused) {
    result.refusal = `I cannot ${refused[1]}. That always needs a person, at every autonomy level. Open the record to do it yourself.`;
    return result;
  }

  if (
    /(^|[.!?;]\s*|\b(please|and|then|can you|could you)\s+)(send|chase|remind)\b/i.test(text) &&
    /reminder|questionnaire|overdue|remind/i.test(text)
  ) {
    result.writes.push("send_reminders");
  }
  if (task) result.writes.push("create_task");
  if (/\b(re-?score|recalculate|refresh the score)\b/i.test(text)) result.writes.push("rescore");

  // A task or score title may mention anything, so it does not trigger reads of its own.
  const question = task ? text.slice(0, task.index) : text;
  if (
    has(
      question,
      /expired|expiring|lapsed|out of date/i,
      /evidence|certificate|document|soc ?2|iso/i,
    )
  )
    result.reads.push("expired_evidence");
  if (has(question, /renew|notice deadline|still be cancel/i)) result.reads.push("renewals");
  if (
    has(
      question,
      /score|rating|risk/i,
      /\bwhy\b|rise|rose|risen|increas|chang|went up|gone up|drop|fell/i,
    )
  )
    result.reads.push("score_change");
  if (has(question, /clause|breach[- ]notif|audit right|liability cap|indemni/i))
    result.reads.push("missing_clause");
  if (
    !result.writes.includes("send_reminders") &&
    has(question, /overdue|outstanding|late/i, /questionnaire/i)
  )
    result.reads.push("overdue_questionnaires");
  if (/\bspend|concentrat|single[- ]source|fourth[- ]part|exposure/i.test(question))
    result.reads.push("spend");
  if (
    !result.reads.length &&
    !result.writes.length &&
    has(question, /vendors?|suppliers?/i, /critical|high(?:est)?[- ]risk|riskiest|top risk|portfolio/i)
  ) {
    result.reads.push("portfolio");
  }
  return result;
}
