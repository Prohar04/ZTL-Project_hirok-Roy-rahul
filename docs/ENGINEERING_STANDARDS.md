# Engineering standards

## Source of truth, in order

1. `prompt/vendor-risk-prompt.md`: the specification.
2. `docs/PROJECT_MEMORY.md`: approved decisions.
3. `supabase/migrations/` and the code: what actually happens.
4. The other documents, which must be corrected when they disagree with the code.

## Update with the change

| Change                              | Update                                      |
| ----------------------------------- | ------------------------------------------- |
| Schema or RLS                       | A new migration, `src/types/database.ts`, `tests/db`, `ARCHITECTURE.md` |
| New environment variable            | `.env.example`, `ENVIRONMENT_SETUP.md`      |
| New dependency or technical choice  | `TECH_STACK.md`                             |
| Feature added, removed or verified  | `IMPLEMENTATION_STATUS.md`                  |
| Requirement or decision             | `PROJECT_MEMORY.md`                         |

## Definition of done

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then `pnpm test:e2e`. With a database change, also `pnpm test:db`.
- Every Supabase call's error is handled: `must()` from `@/lib/db`, or log it.
- Every async view has loading, empty and error states; every form validates and persists.
- Nothing is recorded as verified without having been checked.
