# Progress

## 2026-12-12 — Our Hub assistant
- Ask screen (`/ask`, in the hub bar and a home card): a chat that answers from the apps' data through Gemini, on the shared AI helper (#20). Two calls per question: pick the reads, then answer from only those.
- Aligner Tracker is the first source (today, last 7 days) on sample data; other apps join with one source file and one line in `src/apps/assistant-sources.ts`.

## 2026-12-12 — AI helper
- `src/integrations/ai`: server-only `generateObject` (zod-checked JSON) and `generateText` on Gemini's free tier, with a second model when the first is rate limited and a per-task guard. Needs `GEMINI_API_KEY` (set in Vercel).

## 2026-12-12 — Calendar: screens on sample data
- Agenda, week and month views, quick add with preview and am/pm check, event sheet, badges, new-since-last-visit sheet; all on browser-held sample data.
- Quick add moved to the bottom bar; deletes are soft with Undo. Not yet viewed on a phone.

## 2026-12-12 — Calendar: schema and domain
- Date rules, repeats and the quick-add parser ported from the old deashcal app to typed domain code with 43 tests.
- Schema `calendar` for badges, events and seen marks, with pgTAP tests. People become household badges plus one shared badge. Not applied to production.

## 2026-12-12 — Aligner Tracker: install icon
- Apps can ship their own install icons (`installIcons: 'files'`); Aligner Tracker uses the old app's lilac smile. Phone install untested.

## 2026-12-12 — Aligner Tracker: screens
- Today, Photos, Compare, Progress, Settings and first-time Setup, in the old app's lilac and peach, running on sample data in the browser. Supabase wiring is #13.
- Screens call use cases (one per file, tested with memory repositories) through `aligner.container.ts`; deletes mark rows deleted. Sample data in `aligner.mocks.ts` (ADR-0007 proposed).

## 2026-12-12 — Aligner Tracker: schema
- `aligner` app scaffolded; domain rules ported from the old `logic.js` with tests; schema for treatments, out breaks and photo check-ins plus a private photo bucket, with pgTAP tests. Not applied to production.
- Push reminders dropped for now: the sender was not in the old app's files.

## 2026-12-12 — Our Hub home screen
- Design A on phones, L from 1024 px, B colours in dark; Home and Settings bar; event cards are sample data.
- Services set up and sign-in works; backups go to encrypted GitHub artifacts. Phone installs not yet confirmed.

## 2026-12-12 — Merge and first setup
- PRs #1–#8 merged. Migrate workflow targeted the local database; fixed with `--remote`. Deon is setting up services.

## 2026-12-12 — Operations
- Daily heartbeat cron, weekly encrypted backup, restore check in CI, preview smoke test. All need secrets.

## 2026-12-12 — App template and icons
- `pnpm new-app <slug>`, per-app manifest and generated icon, sign-in without leaving the app address. Phone install untested.
