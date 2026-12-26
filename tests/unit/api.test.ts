import { redirect } from "next/navigation";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

import { apiFetch } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const post = (body: string) => new Request("http://localhost/api", { method: "POST", body });
const echo = apiHandler(async (request: Request) =>
  parseJson(request, z.object({ name: z.string() })),
);

test("wraps the result in data", async () => {
  const response = await echo(post('{"name":"a"}'));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ data: { name: "a" } });
});

test.each([
  ["{", "invalid_json"],
  ['{"name":1}', "invalid_input"],
])("answers 400 to body %s", async (body, code) => {
  const response = await echo(post(body));
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code } });
});

test("hides the message of unexpected errors", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await apiHandler(async () => {
    throw new Error("secret detail");
  })();
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("secret detail");
  expect(log).toHaveBeenCalledOnce();
});

test("lets redirect() through", async () => {
  await expect(apiHandler(async () => redirect("/login"))()).rejects.toThrow("NEXT_REDIRECT");
});

test("apiFetch returns data and throws ApiError", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ data: 1 }));
  expect(await apiFetch("/x")).toBe(1);

  vi.stubGlobal("fetch", async () =>
    Response.json({ error: { code: "nope", message: "No" } }, { status: 403 }),
  );
  await expect(apiFetch("/x")).rejects.toEqual(new ApiError(403, "nope", "No"));

  vi.stubGlobal("fetch", async () => new Response("<html>", { status: 502 }));
  await expect(apiFetch("/x")).rejects.toMatchObject({ status: 502, code: "bad_response" });
});

test("apiFetch reports network failures but passes cancellation through", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  await expect(apiFetch("/x")).rejects.toMatchObject({ status: 0, code: "network_error" });

  vi.unstubAllGlobals();
  await expect(
    apiFetch("http://localhost/x", { signal: AbortSignal.abort() }),
  ).rejects.toMatchObject({ name: "AbortError" });
});
