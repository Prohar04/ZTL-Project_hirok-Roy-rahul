# Implementation status

As of 2026-12-26. **The build is in progress. Nothing has been built for production, opened in a browser or deployed.**

## Built and verified

| Item                                             | How it was checked                |
| ------------------------------------------------ | --------------------------------- |
| Schema, RLS, portal functions, storage policies  | `pnpm test:db` on the local stack |
| Tenant isolation between two anonymous sessions  | `pnpm test:db`                    |
| Daily cron authorisation and run                 | `pnpm test:db`                    |
| Duplicate detection, status transitions, CSV, currency rounding, role permissions | `pnpm test` |

## Built, not yet verified

- Session bootstrap, workspace shell, role and workspace switching, search, saved views.
- AI provider wrapper, job queue, document parsing, approvals, rescoring.
- BotID on workspace creation (it can only be checked on Vercel).

## In progress

Demo data, vendor and intake pages, risk and monitoring, questionnaires and the vendor portal, contracts and renewals, spend and analytics, the AI command center and autonomy center, and the public pages.

## Not started

Browser tests for workflows A to J, remote database setup and deployment.

## Needs the operator

- Enable anonymous sign-ins on the hosted Supabase project.
- No external provider (screening, ratings, company data, spend, signature, email) is connected; all are simulated.
