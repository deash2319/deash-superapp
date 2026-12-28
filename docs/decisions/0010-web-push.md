# ADR-0010: Web push reminders, sent by a Supabase schedule
Date: 2026-12-14 · Status: accepted (Deon, 2026-12-14)

Context: Aligner Tracker's old app sent phone reminders when the aligners had been out for 30 and 60 minutes. Ashleigh uses the app as an installed home-screen app on her iPhone, where web push works (iOS 16.4+). A reminder has to go out within a minute or so of the 30 and 60-minute marks, but Vercel's Hobby plan runs a cron job at most once a day. Sending a push also needs a signing library and keys (VAPID), and the sender has to read subscriptions of a person who is not signed in at that moment.

Options for the schedule:
- A) Vercel cron. Once a day on Hobby, so a 30-minute reminder is impossible.
- B) An outside pinger (cron-job.org, GitHub Actions). Another account to keep, and GitHub's schedule can run late by many minutes and uses Action minutes.
- C) Supabase `pg_cron` + `pg_net`: the database runs a job every minute and calls our own route. Both extensions are on every Supabase plan.

Options for sending:
- A) Write the Web Push encryption by hand. Easy to get subtly wrong.
- B) The `web-push` npm package (MPL-2.0, maintained since 2016, used by most Node push servers).

Decision: schedule C, sender B.
- `core.push_subscriptions` keeps one row per phone (endpoint and keys), private to its owner like ADR-0008's private rows, soft deleted when turned off or when the push service says the phone is gone (404/410).
- `core.call_cron_route(route)` reads the site address (`app_url`) and `CRON_SECRET` (`cron_secret`) from Supabase Vault and calls `/api/cron/<route>` with `Authorization: Bearer <secret>`. It only calls `/api/cron/…` routes, and only the database itself can run it. With no Vault secrets it does nothing, so local stacks and CI never call out.
- Each app schedules its own job with `cron.schedule`, and the job calls the route only when something is due, so most minutes cost nothing.
- **Exception to ADR-0008:** the scheduled sender reads subscriptions and marks them sent with the service role (`SUPABASE_SECRET_KEY`), because no one is signed in when it runs. It reads only the rows of the person a reminder is for, and it only runs behind `CRON_SECRET`. Turning reminders on or off still runs as the signed-in person under RLS.
- Keys: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (secret) and `VAPID_SUBJECT` (`mailto:` address) in Vercel. Generate a pair with `npx web-push generate-vapid-keys`. Changing the pair means every phone has to turn reminders on again.

Consequences: reminders arrive within about a minute of the mark. The site address and cron secret live in Supabase Vault as well as in Vercel, so changing `CRON_SECRET` means changing it in both. `pg_cron` jobs are in the database, so they also run when nothing is deployed: if the route is missing or push is not configured, the call simply fails and nothing is sent. To undo: `cron.unschedule` each job and remove the package.
