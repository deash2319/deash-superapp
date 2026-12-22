# Push

Phone notifications (web push) for any mini-app. Aligner Tracker uses it for its 30 and 60-minute
reminders. Decision and scheduling: ADR-0010.

## Adding it to an app
1. Put `<PushEntry appSlug="<slug>" description="…" />` in the app's Settings screen. It shows
   "Turn on reminders" and asks the phone for permission inside the tap (iOS only allows that).
   Pass `onSendTest` to add a "Send a test" button.
   Elsewhere in the app, `usePushStatus('<slug>')` says whether this phone is signed up (read
   only, nothing saved), for a hint where a missing notification matters (Fitness's rest banner).
2. To send, build a notifier on the server: `createSupabasePushNotifier(createAdminClient(), sender)`
   with `sender = createWebPushSender()` from `src/integrations/push/push.ts` (null when the VAPID
   keys are missing). Then `notify(ownerId, '<slug>', { title, body, url: '/<slug>', tag })`.
3. For timed messages, add a `cron.schedule` job in the app's migration that calls
   `core.call_cron_route('/api/cron/<slug>-<job>')`, and a route under `src/app/api/cron/` that
   checks `isCronRequest`.

## Phones
- iPhone: push only works from the installed home-screen icon (iOS 16.4+). In Safari the entry
  says to add the app to the home screen first.
- The service worker is `public/push-sw.js`, registered with the app's scope (`/<slug>`), so each
  installed icon keeps its own sign-up. Every push shows a notification (iOS requires it); tapping
  it opens or focuses the app at the message's `url`.
- If the person blocked notifications, the entry says to allow them in the phone's settings.

## Data
- Table `core.push_subscriptions`: one row per phone (endpoint and keys), private to its owner
  (`owner_id`, RLS like ADR-0008), soft delete. Turning reminders off soft-deletes the row; a phone
  the push service reports as gone (404/410) is soft-deleted by the sender.
- Signing up and off: `use-push.hook.ts` → `push-browser.ts` (permission, service worker,
  subscription) → server actions in `push.actions.ts` → use cases on the Supabase repository,
  as the signed-in person.
- Sending: `notifyUser` (`push-notify-user.use-case.ts`) sends to each of the person's phones,
  counts sent/gone/failed and marks each row. The Supabase recipient repository uses the service
  role, because no one is signed in when a scheduled job runs (ADR-0010).
- Tests run on the memory repository and a fake phone (`test/push-phone-fake.ts`).

## Settings Deon adds
- Vercel (Production, Preview, Development) and `.env.local`: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY` (secret), `VAPID_SUBJECT` (`mailto:` address). Generate a pair with
  `npx web-push generate-vapid-keys`.
- Supabase Vault (SQL editor), once: `select vault.create_secret('<CRON_SECRET>', 'cron_secret');`
  and `select vault.create_secret('https://<production address>', 'app_url');`.
