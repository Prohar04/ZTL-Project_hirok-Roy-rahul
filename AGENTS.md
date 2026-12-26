<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project conventions

Infrastructure is already set up. Reuse it instead of reinstalling or recreating it. Details are in `docs/`.

- Package manager: pnpm. Before calling work done, run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then `pnpm test:e2e`.
- UI: use `src/components/ui` (shadcn/ui, Radix base, `asChild` works). Add more with `pnpm dlx shadcn@latest add <name>`. Theme colours are CSS variables in `src/app/globals.css`; use tokens such as `bg-background`, not fixed colours.
- Code used by one route stays beside it in `_components`, `_hooks` or `_lib`. Code used by several routes goes in `src/components/<feature>` (one domain), `src/components/shared` (no domain knowledge), `src/hooks`, `src/lib/<domain>` or `src/types`. Full rules: "Code organisation" in `CLAUDE.md`.
- Supabase: `@/lib/supabase/client` in Client Components, `await createClient()` from `@/lib/supabase/server` everywhere on the server. Authorise with `supabase.auth.getClaims()`, never `getSession()`, on the server.
- Session refresh runs in `src/proxy.ts` (Next.js 16 renamed `middleware` to `proxy`). It protects no routes yet.
- Enable Row Level Security, with policies, on every table. The publishable key is public. Writes also require the server's `x-app-key` header: see "Architecture" in `CLAUDE.md`.
- Route Handlers: wrap in `apiHandler`, validate bodies with `parseJson`, throw `ApiError` for messages users may see. Call them with `apiFetch`.
- AI: get the model from `@/lib/ai/model` on the server only. Require a workspace context (`requireContext`) on any route that calls a model, and go through `@/lib/ai/provider` (`generateStructured`, or `assertAiAvailable`/`modelBudget`/`recordSpend`), because each call costs money. Treat document and vendor text as untrusted: wrap it with `untrusted()`. AI SDK 7 patterns are in `docs/TECH_STACK.md`.
- Every async view needs loading, empty and error states: `Skeleton` or `Spinner`, `Empty`, and `Alert` or `error.tsx` (its prop is `retry`, not `reset`).
- Accessibility: label every input, give icon-only buttons an `aria-label`, keep one `h1` per page and visible focus styles.
- Secrets never get a `NEXT_PUBLIC_` prefix. Add each new variable to `.env.example`.

## Project memory

`docs/` is the project's engineering memory. Keep it consistent with the code.

- Before product work, read `docs/PROJECT_MEMORY.md` (requirements) and `docs/IMPLEMENTATION_STATUS.md` (current state), then the document for the area you are changing.
- In the same change, update every document it affects. `docs/ENGINEERING_STANDARDS.md` lists which, along with the source-of-truth order and the definition of done.
- Keep planned and implemented work clearly separate. Never record something as complete or verified without checking it.
