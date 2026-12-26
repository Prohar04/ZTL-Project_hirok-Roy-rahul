import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const resolve = (path: string) => fileURLToPath(new URL(path, import.meta.url));
process.loadEnvFile(".env.local"); // the local stack, never .env

// Integration tests against the local Supabase stack: `pnpm exec supabase start`, then `pnpm test:db`.
export default defineConfig({
  resolve: { alias: { "@": resolve("./src"), "server-only": resolve("./node_modules/server-only/empty.js") } },
  test: { include: ["tests/db/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 60_000, fileParallelism: false },
});
