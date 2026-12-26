import "server-only";

import { openai } from "@ai-sdk/openai";

/** The model to pass to `streamText` or `generateText`. Reads OPENAI_API_KEY and AI_MODEL. */
export function getModel() {
  const modelId = process.env.AI_MODEL;
  if (!process.env.OPENAI_API_KEY || !modelId) {
    throw new Error(
      "AI is not configured. Set OPENAI_API_KEY and AI_MODEL in .env.local (see .env.example).",
    );
  }
  return openai(modelId);
}
