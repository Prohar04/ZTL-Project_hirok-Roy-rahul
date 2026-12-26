import "server-only";

import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";

function configured() {
  const model = process.env.AI_MODEL?.trim();
  if (!model) return null;
  if (process.env.GOOGLE_AI_STUDIO_API_KEY && /gemini/i.test(model)) {
    // Accepts the display name too: "Gemini 3.5 Flash-Lite" is gemini-3.5-flash-lite.
    return { provider: "google" as const, modelId: model.toLowerCase().replace(/\s+/g, "-") };
  }
  if (process.env.OPENAI_API_KEY) return { provider: "openai" as const, modelId: model };
  return null;
}

export const aiConfig = () => (process.env.AI_DISABLED === "1" ? null : configured());

/** The model to pass to `generateText`. Throws when no provider is configured. */
export function getModel() {
  const config = configured();
  if (!config) {
    throw new Error("AI is not configured. Set AI_MODEL with GOOGLE_AI_STUDIO_API_KEY or OPENAI_API_KEY (see .env.example).");
  }
  if (config.provider === "openai") return openai(config.modelId);
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.GOOGLE_AI_STUDIO_API_KEY;
  return google(config.modelId);
}

export function getEmbeddingModel() {
  const config = aiConfig();
  if (!config) return null;
  if (config.provider === "openai") return openai.textEmbedding("text-embedding-3-small");
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.GOOGLE_AI_STUDIO_API_KEY;
  return google.textEmbedding("gemini-embedding-001");
}
