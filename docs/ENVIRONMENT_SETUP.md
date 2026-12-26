# Environment setup

Variables are listed in `.env.example`. Secrets never get a `NEXT_PUBLIC_` prefix and are never typed into the app.

| Variable                                     | Needed for                                |
| -------------------------------------------- | ----------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                   | Everything                                |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`       | Everything                                |
| `APP_SERVER_KEY`                             | Every write (32+ random characters)       |
| `CRON_SECRET`                                | The daily cron                            |
| `SUPABASE_SECRET_KEY`                        | Cron file purge and jobs; webhooks        |
| `GOOGLE_AI_STUDIO_API_KEY`, `AI_MODEL`       | Real AI; without them, rule-based results |
| `WEBHOOK_SECRET`                             | Inbound monitoring webhooks               |
| `AI_DAILY_BUDGET_USD`, `AI_CALLS_PER_HOUR`, `SEEDS_PER_IP_HOUR` | Limits (defaults 2, 60, 10) |

`AI_DISABLED=1` turns the model off, for tests.

## Local

1. `pnpm exec supabase start` (needs Docker), then `pnpm exec supabase status` for the URL and keys.
2. Put them in `.env.local`, with a random `APP_SERVER_KEY` and `CRON_SECRET`.
3. `pnpm db:reset` applies the migrations and registers the key. It only connects to the local database.

Next.js also loads `.env` if present, so a local run uses any AI key found there.

## Hosted Supabase

1. Authentication, Sign In / Providers: enable **anonymous sign-ins**. Without this nobody gets a workspace. Add CAPTCHA protection there for a public deployment.
2. Apply migrations: `pnpm exec supabase db push --db-url "<connection string, port 5432>"`.
3. Register a new random key in the SQL editor, and use the same value as `APP_SERVER_KEY`:

```sql
select private.set_app_key('<a new random value of 32+ characters>');
```

Never reuse the local key, and do not put a key in a tracked file.

## Vercel

Set the variables above for Production, then deploy. `vercel.json` sets the region and the daily cron, which sends `Authorization: Bearer $CRON_SECRET`.
