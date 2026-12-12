# Database

Every change is a file in `migrations/`. Tests in `tests/` run in CI (`pnpm db:start && pnpm test:db`).

`migrate.yml` applies migrations to production after a merge to `main`. It needs the GitHub secrets
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_REF`.

Once, after the first migration has run: in the Supabase dashboard, add `core` to Data API →
Exposed schemas (it is not listed before the schema exists).

## Sign-in setup (once)
1. Set up custom SMTP (Authentication → Emails → SMTP). Free projects on the default sender cannot edit
   templates and only email members of the Supabase organization.
2. In the "Magic Link" email template, show the code `{{ .Token }}` instead of a link.
3. Restrict sign-ups: Authentication → Sign In / Providers → turn off "Allow new users to sign up".
4. In Vercel, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
5. After the migration has run, create the two accounts from your computer:
   `SEED_MEMBERS="Name:email,Name:email" NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… pnpm seed:household --apply`

## Keep-alive and backups
- Vercel (Production): add `SUPABASE_SECRET_KEY` and `CRON_SECRET` (any long random string). Vercel then
  calls `/api/cron/heartbeat` daily.
- GitHub secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`,
  `BACKUP_PASSPHRASE` (keep a copy in your password manager; without it backups cannot be read) and
  `VERCEL_AUTOMATION_BYPASS_SECRET` (Vercel → Settings → Deployment Protection).
- "Backup database" runs weekly and keeps each encrypted dump for 90 days under the run's artifacts.
  Photos in Storage are not included. GitHub pauses schedules after 60 days without repository activity.
- Restore into an empty database:
  `gpg -d backup.tar.gz.gpg | tar -xz && scripts/restore.sh dump "<connection string>"`
