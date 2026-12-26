import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";

import { getModel } from "@/lib/ai/model";
import { createClient as createBrowser } from "@/lib/supabase/client";
import { updateSession } from "@/lib/supabase/proxy";
import { createClient as createServer } from "@/lib/supabase/server";

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }));

const names = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "OPENAI_API_KEY",
  "AI_MODEL",
  "GOOGLE_AI_STUDIO_API_KEY",
];

beforeEach(() => names.forEach((name) => vi.stubEnv(name, "")));

test("without credentials, clients explain what to set and the proxy passes through", async () => {
  expect(() => createBrowser()).toThrow("Supabase is not configured");
  await expect(createServer()).rejects.toThrow("Supabase is not configured");
  expect(() => getModel()).toThrow("AI is not configured");
  expect((await updateSession(new NextRequest("http://localhost/"))).status).toBe(200);
});

test("with placeholder credentials, clients initialise", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://placeholder.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "placeholder");
  vi.stubEnv("OPENAI_API_KEY", "placeholder");
  vi.stubEnv("AI_MODEL", "some-model");

  const server = await createServer();
  expect(server.auth).toBeDefined();
  expect(server.storage).toBeDefined();
  expect(createBrowser().auth).toBeDefined();
  expect(getModel().modelId).toBe("some-model");
  expect((await updateSession(new NextRequest("http://localhost/"))).status).toBe(200);
});

test("a Gemini display name resolves to its model id", () => {
  vi.stubEnv("GOOGLE_AI_STUDIO_API_KEY", "placeholder");
  vi.stubEnv("AI_MODEL", "Gemini 3.5 Flash-Lite");
  expect(getModel().modelId).toBe("gemini-3.5-flash-lite");
});
