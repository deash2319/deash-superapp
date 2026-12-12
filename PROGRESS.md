# Progress

## 2026-12-12 — Gym: AI coach and Feedback
- Plan builds a routine with the coach from 3-rep maxes around injuries, as a preview to use or try again; exercise cards have form tips; workouts can get a calorie estimate from the coach.
- Gemini is called only from server actions for signed-in members; only lift names, maxes, sets and injury area, side and level are sent, never notes.
- Feedback on Me, about any of the four tabs. Tests for every new function, use case and component.

## 2026-12-12 — Gym: screens on sample data
- Today, History, Plan and Me behind a bottom tab bar, with set logging, a rest timer, weight suggestions, injury warnings, cardio, maxes, injuries and body weight; all on browser-held sample data. Lime dumbbell install icon. Not yet viewed on a phone.

## 2026-12-12 — Gym: schema and domain
- `fitness` app (Gym) scaffolded from Deon's design; domain rules for sets, weight suggestions, calories, 3-rep maxes, injuries and AI routine checks, with tests.
- Schema `fitness` for exercises, routines, workouts, lift sets, cardio, maxes, injuries and body weight, with pgTAP tests (ADR-0005 proposed). Not applied to production.

## 2026-12-13 — Calendar: tests for every file
- Unit tests for the sample data, hooks, every component and the week screen, next to each file; a Playwright smoke test that signs in, adds an event and finds it on the agenda and the week.
- Found while testing: quick add only understands full day names ("wednesday", not "wed"), as in the old app.

## 2026-12-13 — Feedback notes
- Shared Feedback section for every app's Settings (`src/lib/feedback`), filed against the screen seen last; hub Feedback tab with open/done, kind and app filters.
- Notes are kept in the browser for now; the `core.feedback` table and RLS tests are on main; wiring is #24.

## 2026-12-12 — Macros: screens and AI estimate
- Today, Week and Settings screens on sample data, with a bottom tab bar and install icons.
- Log a meal from a photo or a few words: Gemini estimates it on the server, the sheet shows a range and a Small, Regular or Large pick, and every number stays editable.
- Tests for every screen, component, hook, the server action, the container and the sample data.

## 2026-12-13 — Calendar: bottom bar
- Agenda, Week and Month moved from the top into a bottom bar shaped like Aligner Tracker's; quick add sits just above it.

## 2026-12-12 — Macros: schema and domain
- New `macros` app built from Deon's design: domain rules and use cases with tests, including the AI meal estimate behind a port.
- Schema `macros` for daily targets and food entries, with pgTAP tests. Not applied to production.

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

## 2026-12-12 — Shell screens
- Directory from `src/apps/registry.ts`, `sample` app with its own theme. Wireframe awaits approval: https://claude.ai/artifact/6zfvVPwHrKZZuxpeaDxYxT

## 2026-12-12 — Design system
- Tokens, button, input, sheet, list row, states, toast (ADR-0006 proposed). Look is neutral until chosen.

## 2026-12-12 — Login
- Email code sign-in, session guard in `src/proxy.ts`, household seed script. Needs custom SMTP and env vars.
