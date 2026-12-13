# Progress

## 2026-12-13 — Calendar: smart add
- Quick add asks Gemini when the rules can't read a line: moving or renaming an event, removing one day of a repeat, vague dates ("the day after tomorrow", "next weekend"), and questions ("what's on saturday?"). Every change shows a card first and has Undo.
- Only titles, who and times for the next 60 days are sent; lines the rules can read stay in the browser. Short day names ("wed", "thurs") now work.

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
