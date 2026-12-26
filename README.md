# VendorOS

AI vendor risk and procurement intelligence: supplier intake, assessments, questionnaires, contracts, renewals, monitoring and spend in one workspace. There is no login: each visitor gets a private workspace of synthetic demo data.

What works today is recorded in [implementation status](docs/IMPLEMENTATION_STATUS.md).

## Start

Needs Node.js 24, pnpm 11, Docker and `psql`.

```bash
pnpm install
pnpm exec supabase start
cp .env.example .env.local   # then fill in the values, see docs/ENVIRONMENT_SETUP.md
pnpm db:reset                # applies migrations and registers the app key locally
pnpm dev                     # http://localhost:3000
```

## Scripts

| Command             | What it does                                                      |
| ------------------- | ----------------------------------------------------------------- |
| `pnpm dev`          | Development server (Turbopack)                                    |
| `pnpm build`        | Production build                                                  |
| `pnpm start`        | Serve the production build                                        |
| `pnpm lint`         | ESLint                                                            |
| `pnpm typecheck`    | Generate route types, then run TypeScript                         |
| `pnpm test`         | Unit tests (Vitest)                                               |
| `pnpm test:watch`   | Unit tests, rerun on change                                       |
| `pnpm test:db`      | Row Level Security, isolation and cron tests on the local stack   |
| `pnpm test:e2e`     | Browser tests (Playwright), after `pnpm build`                    |
| `pnpm db:reset`     | Recreate the local database and register `APP_SERVER_KEY`         |
| `pnpm db:key`       | Register the local app key again                                  |
| `pnpm format`       | Format with Prettier                                              |
| `pnpm format:check` | Check formatting                                                  |

On a new machine, run `pnpm exec playwright install chromium` before `pnpm test:e2e`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): request, data, job and AI flows
- [Tech stack](docs/TECH_STACK.md): versions, decisions and AI patterns
- [Code organisation](CLAUDE.md#code-organisation-local-or-global): where code goes
- [Environment setup](docs/ENVIRONMENT_SETUP.md): local stack, Supabase and Vercel
- [Project memory](docs/PROJECT_MEMORY.md): requirements and decisions
- [Implementation status](docs/IMPLEMENTATION_STATUS.md): what is built, verified and missing
- [Engineering standards](docs/ENGINEERING_STANDARDS.md): how work is done
