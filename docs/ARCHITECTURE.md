# Architecture

A modular monolith: one Next.js app on Vercel and one Supabase project (PostgreSQL, anonymous sign-ins, private Storage, Realtime). The database schema is `supabase/migrations/`.

## Who can reach what

| Caller         | Client                                  | Limits                                                          |
| -------------- | --------------------------------------- | --------------------------------------------------------------- |
| Visitor page   | `ctx.db`                                | RLS: own workspaces, and only what the acting staff role may see |
| Route Handler  | `ctx.sys()` after `requireContext()`    | RLS: own workspaces; code filters by `workspace_id`             |
| Visitor token  | PostgREST directly, without the app key | Reads under RLS; cannot write tables                            |
| Vendor portal  | `anonymousClient()`                     | Only the `portal_*` functions, scoped by a hashed token         |
| Cron, webhooks | `adminClient()` (secret key)            | No RLS: every query names its workspace                         |

- **Write gate.** RLS write policies require the server-only header `x-app-key`, whose hash is in `private.config`. The publishable key and a visitor's token are not enough, so business rules cannot be bypassed.
- **Roles.** A visitor switches between staff records. The active one is stored on the server; `src/lib/auth/permissions.ts` checks actions and RLS limits reads.
- **Tenancy.** Composite foreign keys `(workspace_id, record_id)` stop a record referring into another workspace.

## Rules held by the database

- Approval decisions and their effects apply in one transaction (`open_approval`, `decide_approval_step`).
- Nobody approves their own request or accepts their own exception.
- `audit_events` and `risk_scores` are append-only; a generic trigger records before and after.
- Published questionnaire versions are immutable.
- An accepted risk factor cannot outlive the evidence behind it.

## Flows

- **Session.** The browser signs in anonymously, then `POST /api/workspace/bootstrap` seeds a primary workspace and a second one used to show isolation.
- **Jobs.** Work such as document parsing goes to `outbox_jobs` and runs with `after()` once the response is sent. A page load catches up date checks, stale scores and waiting jobs. The daily cron does the same for visitors who did not return. All effects have a dedupe key.
- **Uploads.** The browser uploads straight to Storage with a signed URL; the server records the file and queues parsing. Files are not malware scanned, and the UI says so.
- **Scoring.** `src/lib/domain/scoring.ts` computes a deterministic, versioned weighted score. AI may propose factor values; a person accepts them. Unknown never lowers risk.
- **AI.** `src/lib/ai/provider.ts` is the only path to a model: budget, rate limit, untrusted-text fencing and a log row in `ai_tasks`. Without a model, a rule-based result is used and labelled.

## Where code lives

| Area             | Code                                                           |
| ---------------- | -------------------------------------------------------------- |
| Session, tenancy | `src/lib/tenancy`, `src/lib/supabase`, `src/lib/auth`          |
| Domain rules     | `src/lib/domain`, `src/lib/workflow`, `src/lib/risk`           |
| Jobs, documents  | `src/lib/jobs`, `src/lib/documents`                            |
| Workspace pages  | `src/app/app/*`, with Route Handlers in `src/app/api/*`        |
| Vendor portal    | `src/app/portal`                                               |
| Demo data        | `src/lib/seed`, `src/lib/packs`                                |
| External systems | `src/lib/adapters`: simulated; no real provider is connected   |
