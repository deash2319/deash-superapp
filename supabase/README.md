# Database

Every change is a file in `migrations/`. Tests in `tests/` run in CI (`pnpm db:start && pnpm test:db`).

`migrate.yml` applies migrations to production after a merge to `main`. It needs the GitHub secrets
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_REF`.

Once, in the Supabase dashboard: add `core` to Data API → Exposed schemas, and turn off new sign-ups.
