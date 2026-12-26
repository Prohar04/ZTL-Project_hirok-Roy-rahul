/** Splits a document into passages of about `size` characters for embedding, keeping paragraphs whole. */
export function chunkText(content: string, size = 900): string[] {
  const parts = content
    .split(/\n{2,}/)
    .flatMap(
      (paragraph) =>
        paragraph
          .trim()
          .match(new RegExp(`[\\s\\S]{1,${size}}(?=\\s|$)|[\\s\\S]{1,${size}}`, "g")) ?? [],
    );
  const chunks: string[] = [];
  for (const part of parts) {
    const last = chunks.length - 1;
    if (last >= 0 && chunks[last].length + part.length < size) chunks[last] += `\n\n${part.trim()}`;
    else chunks.push(part.trim());
  }
  return chunks.filter(Boolean);
}

/** An any-word query for Postgres web search, so a whole question still matches. */
export function anyWord(question: string) {
  const skip = new Set([
    "the",
    "and",
    "for",
    "our",
    "are",
    "what",
    "which",
    "does",
    "with",
    "how",
    "can",
    "who",
    "why",
    "when",
    "this",
    "that",
    "about",
    "have",
    "has",
  ]);
  const words = question.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  return [...new Set(words.filter((word) => !skip.has(word)))].slice(0, 12).join(" or ");
}
