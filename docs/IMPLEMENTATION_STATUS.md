# Implementation status

As of 2026-12-26. **Built and running locally. Not deployed.** The hosted database is still empty.

## Verified

| Item                                                                 | How it was checked                 |
| -------------------------------------------------------------------- | ---------------------------------- |
| Production build                                                     | `pnpm build`                       |
| 41 routes and 11 record pages load without server or page errors      | Scripted visit of the built app    |
| Anonymous session creates the demo workspaces                        | Same visit, local Supabase         |
| Schema, RLS, portal functions, storage policies, tenant isolation    | `pnpm test:db`                     |
| Demo data for both workspaces; contract citations match their pages  | `pnpm test:db`                     |
| Daily cron authorisation and run                                     | `pnpm test:db`                     |
| Scoring, dates, rules, parsing, permissions and other pure logic     | `pnpm test`                        |

## Built, not verified

- **Workflows A to J end to end in a browser.** Pages load; forms and buttons have not been clicked through. No browser test exists, and `tests/e2e/smoke.spec.ts` was not updated or run.
- Mobile layout and keyboard use.
- Any call to a real AI model: only the rule-based path has run.
- Contract upload, extraction, approval and simulated send.
- "Delete my data" with uploaded files.
- BotID, which only works on Vercel.
- `pnpm test:db` and `pnpm lint` were not rerun after the last fixes.

## Known gaps

- No logo upload, and no image analysis in the AI adapter.
- Audit export stops at 1,000 rows. Stored renewal review packs include spend figures that legal and compliance can read.
- The demo data has no earlier year of spend, so period comparison shows a dash.
- The monthly spend chart on `/app/analytics` has no table or CSV alternative.
- Verified evidence sets its risk factors to a fixed value.
- Uploaded files are not malware scanned.
- No external provider (screening, ratings, company data, spend, signature, email) is connected; all are simulated.

## To deploy

1. Enable anonymous sign-ins on the hosted Supabase project.
2. Apply the three migrations and set a new app key (`ENVIRONMENT_SETUP.md`). A dry run on 2026-12-26 listed all three as pending.
3. Create the Vercel project, set the variables and deploy.
