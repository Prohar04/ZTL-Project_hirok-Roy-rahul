# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Project conventions and the pre-completion checks are in AGENTS.md, imported here:

@AGENTS.md

## Product

The product is VendorOS, a multi-tenant AI vendor risk and procurement platform. The full specification is `prompt/vendor-risk-prompt.md`. Read `docs/PROJECT_MEMORY.md` before any product work: it holds the approved decisions, required public routes, source-of-truth rules, build order and non-negotiable rules.

The product is Next.js hosted on Vercel, with no login or signup: visitors get a silent Supabase anonymous session. This was decided on 2026-12-26 and is recorded in `docs/PROJECT_MEMORY.md`.

## Commands

All scripts are listed in `README.md`. Less obvious usage:

```bash
pnpm vitest run tests/unit/api.test.ts          # one unit test file
pnpm vitest run -t "wraps the result in data"   # unit tests by name
pnpm build && pnpm test:e2e                     # e2e serves the production build on port 3100, so rebuild after changes
pnpm test:e2e smoke.spec.ts --project=desktop   # one e2e file, one viewport (desktop or mobile)
```

Vitest only picks up `tests/unit/**/*.test.ts` (not `.tsx`) and runs in Node, without a DOM. It aliases `server-only` to an empty module so server code can be imported in tests.

The project directory name ends with a space. Quote the path in shell commands.

## Code organisation: local or global

Split work into small files with one job each. A `page.tsx` only loads data and composes components; UI sections, stateful logic (hooks) and pure helpers go in their own files. Place each file by who uses it:

| Kind      | Local: one route uses it       | Global: two or more routes use it                                                                         |
| --------- | ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Component | `src/app/<route>/_components/` | `src/components/<feature>/` if tied to one domain, `src/components/shared/` if it has no domain knowledge |
| Hook      | `src/app/<route>/_hooks/`      | `src/hooks/`                                                                                              |
| Helper    | `src/app/<route>/_lib/`        | `src/lib/<domain>/`                                                                                       |
| Type      | Next to the code that uses it  | `src/types/`                                                                                              |

- Before creating a component, hook or helper, search the global folders and reuse or extend what exists.
- Start local. When a second route needs the code, move it to the global folder and update its imports. Never copy it.
- A route never imports from another route's `_` folders, and global code never imports from `src/app`.
- Zod schemas and business rules shared by a form and its Route Handler start in `src/lib/<domain>/`.
- `src/components/ui/` is only for shadcn/ui components.
- Tests for local code still go in `tests/unit/`; Vitest ignores tests placed beside the code.

## Architecture

**Request and session flow.** `src/proxy.ts` runs on every non-static request and calls `updateSession` in `src/lib/supabase/proxy.ts`, which refreshes the Supabase cookies. Server Components cannot write cookies, so the server client ignores those write failures and relies on the proxy. Route protection belongs in `updateSession`; any redirect added there must copy the cookies and cache headers from `response`, or the user is signed out.

**API contract.** `apiHandler` (server) and `apiFetch` (client) are two halves of one contract, typed by `ApiResponse` in `src/types/api.ts`: `{ data }` or `{ error: { code, message } }`. Only `ApiError` messages reach the user; anything else is logged and returned as a generic 500. A handler that returns a `Response`, such as an AI stream, is passed through unwrapped, so do not call it with `apiFetch`.

**Writes and reads.** RLS accepts writes only with the server-only `x-app-key` header, so a visitor's own token cannot write through PostgREST. `getContext()` gives `ctx.db` (reads as the acting staff role) and `ctx.sys()` (whole workspace; use only after `requireContext(permission)` and filter by `workspace_id`). The portal and cron use `anonymousClient()`; only cron and webhooks may use `adminClient()`.

**Missing credentials.** Supabase and AI settings are checked when a client is created, not on import. The app must keep building and running without `.env.local`; `tests/unit/config.test.ts` covers this.

**Database tests.** `pnpm test:db` runs isolation and RLS tests against the local stack (`pnpm exec supabase start`, then `pnpm db:reset`, which also registers `APP_SERVER_KEY` from `.env.local`). It reads `.env.local` and refuses a remote URL.

`cacheComponents` is deliberately off, and TypeScript is held at 6.0. The reasons are in `docs/TECH_STACK.md`.
