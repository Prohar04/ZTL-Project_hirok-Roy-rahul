import type { Tables } from "@/types/database";

import { lines } from "./rules";
import type { ClauseResult } from "./types";

export type PlaybookEntry = Pick<
  Tables<"clause_playbooks">,
  "clause_type" | "title" | "required" | "preferred" | "acceptable" | "unacceptable" | "fallback_wording" | "keywords" | "unacceptable_patterns" | "preferred_patterns"
>;

const flat = (text: string) => text.toLowerCase().replace(/\s+/g, " ");

/** Users edit patterns, so an invalid one, or a nested quantifier that could hang the server, is read as literal text. */
function matcher(pattern: string): RegExp {
  const literal = () => new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (pattern.length > 200 || /[+*}]\)[+*?{]/.test(pattern)) return literal();
  try {
    return new RegExp(pattern, "i");
  } catch {
    return literal();
  }
}

/**
 * Compares a contract with the playbook. `documents` are page lists, latest amendment first: the newest
 * document that mentions a clause decides it. Patterns are case-insensitive regular expressions.
 */
export function comparePlaybook(playbook: PlaybookEntry[], documents: string[][]): ClauseResult[] {
  const all = documents.map(lines);
  return playbook.flatMap((entry): ClauseResult[] => {
    const base = { clause_type: entry.clause_type, title: entry.title, fallback_wording: entry.fallback_wording };
    const keywords = entry.keywords.map(flat).filter(Boolean);
    for (const document of all) {
      const matches = document.filter((line) => keywords.some((k) => flat(line.text).includes(k)));
      if (!matches.length) continue;
      const find = (patterns: string[]) => {
        for (const pattern of patterns.filter(Boolean).map(matcher)) {
          for (const line of matches) {
            const hit = flat(line.text).match(pattern);
            if (hit) return { line, phrase: hit[0] };
          }
        }
      };
      const bad = find(entry.unacceptable_patterns);
      const good = bad ? undefined : find(entry.preferred_patterns);
      const line = bad?.line ?? good?.line ?? matches[0];
      return [{
        ...base,
        quote: line.text,
        page: line.page,
        assessment: bad ? "unacceptable" : good ? "preferred" : "acceptable",
        explanation: bad
          ? `Contains “${bad.phrase}”. Unacceptable position: ${entry.unacceptable}`
          : good
            ? `Matches the preferred position: ${entry.preferred}`
            : `No flagged wording found. Check it against the acceptable position: ${entry.acceptable}`,
      }];
    }
    return entry.required ? [{ ...base, quote: null, page: null, assessment: "missing", explanation: `No clause found. Preferred position: ${entry.preferred}` }] : [];
  });
}
