# Database

Every change is a file in `migrations/`. Tests in `tests/` run in CI (`pnpm db:start && pnpm test:db`).

`migrate.yml` applies migrations to production after a merge to `main`. It needs the GitHub secrets
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_REF`.

Once, in the Supabase dashboard: add `core` to Data API → Exposed schemas, and turn off new sign-ups.

## Sign-in setup (once)
1. Set up custom SMTP (Authentication → Emails → SMTP). Free projects on the default sender cannot edit
   templates and only email members of the Supabase organization.
2. In the "Magic Link" email template, show the code `{{ .Token }}` instead of a link.
3. Restrict sign-ups: Authentication → Sign In / Providers → turn off "Allow new users to sign up".
4. In Vercel, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
5. After the migration has run, create the two accounts from your computer:
   `SEED_MEMBERS="Name:email,Name:email" NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… pnpm seed:household --apply`
