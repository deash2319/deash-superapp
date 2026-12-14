# Progress

## 2026-12-14 — Feedback notes in Supabase (#24)
- Notes now save to `core.feedback` through server actions, so both members see every note on any device, each marked with who wrote it; the hub reads again when the app comes back on screen.
- Each app's Settings lists its open notes. Notes kept in a browser before this move into the database on first open, once. No migration: the table's RLS already shares notes across the household.
## 2026-12-14 — Gym reads and writes Supabase
- Gym's screens now save to and read from the `fitness` tables: each change is a server action that checks the input, finds the signed-in person and their household, and runs the use case on Supabase repositories, under the tables' RLS.
- The coach runs inside those server actions; the sample data and its buttons on Me are gone from the live app and kept for tests. No database change was needed.

## 2026-12-14 — Money: reads and writes Supabase
- Supabase repositories and mappers for all eight Money tables; a household lookup; the container builds them per request for the signed-in person, so RLS keeps Mine private.
- Server actions for the overview and every change: zod-checked input, signed-out and no-household answers; the store calls them, says when a save fails and offers a retry when loading fails. New households get starter categories once.
- Sample data stays for tests and for local work without Supabase settings. No new migration: the schema's grants and RLS already cover it.

## 2026-12-14 — Aligner Tracker: real data (#13)
- Screens now read and write Supabase: server actions check input, find the signed-in member's household and run the use cases on Supabase repositories (PRs #44 and this one).
- Photos are shrunk in the browser, stored in the private `aligner-photos` bucket and shown through signed addresses; server actions accept up to 4 MB.
- Sample data and the "Test data" card are gone from the app; the mocks stay for tests.

## 2026-12-14 — Macros: reads and writes Supabase
- Supabase repositories and mappers for foods and targets; a household lookup; the container builds them per request for the signed-in person.
- Server actions for the overview, save, delete, restore and targets: zod-checked input, signed-out and no-household answers; the store calls them and shows a retry screen when loading fails.
- Sample data stays for tests and for local work without Supabase settings. No new migration: the schema's grants and RLS already cover it.

## 2026-12-13 — Docs caught up; deploys on Deon's green light
- Repo made public by Deon, so GitHub checks run free again; recorded in the overview and standards §8.
- ADR-0009 (accepted): Vercel's automatic builds are off; PRs merge when CI passes, and production deploys only when Deon says so, all merged work in one go. Recorded in CLAUDE.md, overview, architecture, standards and playbook.
- Roadmap and app catalog now show the AI helper done, and Macros, Gym (with its AI coach), Money, Aligner Tracker, Calendar (with smart add) and the Hub assistant on sample data; Deon's TODO lists the schemas to expose and the deploy.
- Standards and playbook: every mini-app has a bottom tab bar and Feedback in Settings, and is built on browser-held sample data first.

## 2026-12-13 — Calendar: smart add
- Quick add asks Gemini when the rules can't read a line: moving or renaming an event, removing one day of a repeat, vague dates ("the day after tomorrow", "next weekend"), and questions ("what's on saturday?"). Every change shows a card first and has Undo.
- Only titles, who and times for the next 60 days are sent; lines the rules can read stay in the browser. Short day names ("wed", "thurs") now work.

## 2026-12-12 — Gym: AI coach and Feedback
- Plan builds a routine with the coach from 3-rep maxes around injuries, as a preview to use or try again; exercise cards have form tips; workouts can get a calorie estimate from the coach.
- Gemini is called only from server actions for signed-in members; only lift names, maxes, sets and injury area, side and level are sent, never notes.
- Feedback on Me, about any of the four tabs. Tests for every new function, use case and component.

## 2026-12-13 — Cheaper CI
- History scanned for secrets before going public: nothing found.
- CI: a newer push cancels the PR's older run; the generated-app and backup-restore jobs run only when their files change (`scripts/ci-changes.ts`); smoke runs cancel older ones too.
- Pre-push hook (`.githooks/pre-push`, on after `pnpm install`) runs typecheck, lint, format and unit tests. Standards §8 now says: test locally, push once per task.

## 2026-12-12 — Gym: screens on sample data
- Today, History, Plan and Me behind a bottom tab bar, with set logging, a rest timer, weight suggestions, injury warnings, cardio, maxes, injuries and body weight; all on browser-held sample data. Lime dumbbell install icon. Not yet viewed on a phone.

## 2026-12-12 — Aligner Tracker: unit tests
- Every Aligner function, hook, component and screen now has a colocated test: memory repositories, sample data, container, both hooks, all 12 components and all 6 screens.
- Standards §8 and CLAUDE.md now say every function and component gets a test next to it in `src/apps/<slug>/`.

## 2026-12-12 — Our Hub assistant
- Ask screen (`/ask`, in the hub bar and a home card): a chat that answers from the apps' data through Gemini, on the shared AI helper (#20). Two calls per question: pick the reads, then answer from only those.
- Aligner Tracker is the first source (today, last 7 days) on sample data; other apps join with one source file and one line in `src/apps/assistant-sources.ts`.

## 2026-12-12 — Gym: schema and domain
- `fitness` app (Gym) scaffolded from Deon's design; domain rules for sets, weight suggestions, calories, 3-rep maxes, injuries and AI routine checks, with tests.
- Schema `fitness` for exercises, routines, workouts, lift sets, cardio, maxes, injuries and body weight, with pgTAP tests (ADR-0005 proposed). Not applied to production.

## 2026-12-13 — Calendar: tests for every file
- Unit tests for the sample data, hooks, every component and the week screen, next to each file; a Playwright smoke test that signs in, adds an event and finds it on the agenda and the week.
- Found while testing: quick add only understands full day names ("wednesday", not "wed"), as in the old app.

## 2026-12-13 — Feedback notes
- Shared Feedback section for every app's Settings (`src/lib/feedback`), filed against the screen seen last; hub Feedback tab with open/done, kind and app filters.
- Notes are kept in the browser for now; the `core.feedback` table and RLS tests are on main; wiring is #24.
