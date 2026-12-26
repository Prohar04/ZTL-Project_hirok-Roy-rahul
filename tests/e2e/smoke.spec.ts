import { expect, test } from "@playwright/test";

test("home page renders without console errors and switches theme", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));

  await page.emulateMedia({ colorScheme: "light" });
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await background()).not.toBe(light);
  expect(errors).toEqual([]);
});

test("health endpoint and 404 page respond", async ({ page, request }) => {
  const health = await request.get("/api/health");
  expect(await health.json()).toEqual({ data: { status: "ok" } });

  expect((await page.goto("/does-not-exist"))?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Go home" })).toBeVisible();
});
