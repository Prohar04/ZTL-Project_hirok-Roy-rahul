# Hackathon App

A Next.js, shadcn/ui and Supabase environment, ready for product code. It contains no product features yet.

## Start

Needs Node.js 24 and pnpm 11.

```bash
pnpm install
cp .env.example .env.local   # then fill in the values
pnpm dev                     # http://localhost:3000
```

The app also runs without `.env.local`. Supabase and AI calls then fail with a message naming the missing variables.

## Scripts

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `pnpm dev`          | Development server (Turbopack)                 |
| `pnpm build`        | Production build                               |
| `pnpm start`        | Serve the production build                     |
| `pnpm lint`         | ESLint                                         |
| `pnpm typecheck`    | Generate route types, then run TypeScript      |
| `pnpm test`         | Unit tests (Vitest)                            |
| `pnpm test:watch`   | Unit tests, rerun on change                    |
| `pnpm test:e2e`     | Browser tests (Playwright), after `pnpm build` |
| `pnpm format`       | Format with Prettier                           |
| `pnpm format:check` | Check formatting                               |

On a new machine, run `pnpm exec playwright install chromium` before `pnpm test:e2e`.

## Documentation

- [Tech stack](docs/TECH_STACK.md): versions, decisions and AI patterns
- [Code organisation](CLAUDE.md#code-organisation-local-or-global): where code goes
- [Environment setup](docs/ENVIRONMENT_SETUP.md): Supabase, OpenAI, GitHub and Vercel
- [Project memory](docs/PROJECT_MEMORY.md): product specification
- [Implementation status](docs/IMPLEMENTATION_STATUS.md): what is built and what is next
- [Engineering standards](docs/ENGINEERING_STANDARDS.md): how work is done, with an index of the other documents
