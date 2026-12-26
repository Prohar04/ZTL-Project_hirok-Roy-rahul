import { z } from "zod";

const text = z.string().trim().min(1).max(2000);
/** One entry per line. Phrases may contain commas. */
const list = z.string().max(2000).nullish().transform((v) => (v ?? "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 30));

export const playbookSchema = z.object({
  title: z.string().trim().min(1).max(100),
  required: z.boolean().default(true),
  preferred: text,
  acceptable: text,
  unacceptable: text,
  fallback_wording: text,
  keywords: list,
  unacceptable_patterns: list,
  preferred_patterns: list,
});
