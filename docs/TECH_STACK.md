# Tech stack

Exact versions are in `package.json`. Node 24, pnpm 11.

| Area     | Choice                                                                     |
| -------- | -------------------------------------------------------------------------- |
| App      | Next.js 16 App Router, React 19, TypeScript 6.0                            |
| UI       | Tailwind CSS 4, shadcn/ui (Radix), Lucide, Recharts, sonner                |
| Data     | Supabase (PostgreSQL, anonymous sign-ins, Storage, Realtime, pgvector)     |
| AI       | AI SDK 7 with Google Gemini, or OpenAI; rule-based fallback                |
| Files    | `unpdf` (PDF), `mammoth` (DOCX)                                            |
| Abuse    | Vercel BotID, database rate limits, a daily AI spend cap                   |
| Tests    | Vitest (unit and database), Playwright (browser)                           |
| Hosting  | Vercel, region `dub1`, one daily cron                                      |

## Decisions

- **`cacheComponents` is off.** It fails the build when a page reads `cookies()` outside `<Suspense>`, which authenticated pages do.
- **TypeScript stays on 6.0.** `typescript-eslint` supports versions below 6.1.
- **`proxy.ts`, not `middleware.ts`.** Next.js 16 renamed it. It only refreshes the session cookie.
- **Queue in Postgres.** No extra service; see `ARCHITECTURE.md`.
- **One daily cron.** The Vercel Hobby plan allows no more often than that, so page loads also run catch-up.

## AI SDK 7 patterns

- Structured output: `generateText({ model, instructions, prompt, output: Output.object({ schema }) })`, then `result.output`.
- Tools: `tool({ description, inputSchema, execute })`; bound a loop with `stopWhen`.
- Call a model only through `src/lib/ai/provider.ts`, or use its `assertAiAvailable`, `modelBudget` and `recordSpend`.
- Wrap document and vendor text in `untrusted()`; it is data, never instructions.

Before using a Next.js API, read the guide in `node_modules/next/dist/docs/`.
