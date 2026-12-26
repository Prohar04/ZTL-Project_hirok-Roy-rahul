import { describe, expect, test } from "vitest";

import { GET } from "@/app/api/cron/daily/route";

const call = (authorization?: string) => GET(new Request("http://localhost/api/cron/daily", { headers: authorization ? { authorization } : {} }));

describe("daily cron", () => {
  test("refuses callers without the secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
  });

  test("runs checks, purge and waiting jobs with it", async () => {
    const response = await call(`Bearer ${process.env.CRON_SECRET}`);
    const body = await response.json();
    expect(response.status, JSON.stringify(body)).toBe(200);
    expect(body.data.usersRemoved).toBeTypeOf("number");
  });
});
