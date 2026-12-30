# Progress

## 2026-12-30 — Fitness: a workout for today from the coach

- Today → Ask the coach for today: what to train (or let it pick), minutes, a note. It sees the last two weeks, cardio and dancing included; nothing is saved until Start.
- One-off: the weekly plan stays and does not move on. Kept as a one-day routine that is never active (ADR-0005 amendment, proposed). No migration.
- A plan with many more reps than last time's heavy sets now suggests a lighter weight, on every lifting card.
- Checked in Chrome at phone size, light and dark, on sample data with a made-up coach reply; not with Gemini, on a real phone or in Glass.

## 2026-12-30 — Fitness: 3-rep progress, and more lifts for the coach

- Me's 3-rep maxes fill in from logged sets, with about what three reps would be now; History charts that estimate, and bodyweight lifts and holds show their bests in words.
- A set that beats your best says so. The first time and warm-ups stay quiet.
- The coach could only plan library lifts already on the list. Now it has your own lifts and the whole library, which grew by 44; new ones join the list when a plan is used.
- No migration. ADR-0005 amendment (proposed).

## 2026-12-30 — Fitness: added weight, holds, and how hard a set was

- Bodyweight exercises and holds take added weight, starting at 0; sets read "8 reps", "+10 kg × 8" or "+10 kg · 45 s".
- How hard a set was is optional; a blank is read from an earlier set like it, and the card says so. Lifting calories go by it (MET 3.5, 5 or 6).
- The coach gets every set in order in place of totals, so it can tell warm-ups; holds no longer reach it as 0 reps.
- A lift that loads an injured area is never told to go up, and a first-time lift starts at 0 kg, not 20.
- Migration (additive): `20261230180000_fitness_set_effort` (3 pgTAP tests).

## 2026-12-30 — Fitness: finished workouts can be changed

- History → a workout → Edit: name, date and times, and any set or exercise; for cardio, every field. Saved in one go; leaving with changes asks first.
- Calories by formula follow a changed time or effort; a figure typed in or from the coach is kept, and the sheet says when the coach's is out of date.
- Delete workout no longer asks with the browser's box: it deletes at once, with Undo. No migration.
- Fixed on the way: the stepper's + and − submitted any form they were in, so changing the share of dancing could save the session early.
- Checked in Chrome at phone size, light and dark, on sample data; not on a real phone or in Glass.

## 2026-12-30 — Fitness: better cardio, and active calories

- Log cardio: a past day, fields that fit the activity, intensity, and Dance with its type and the share of time spent dancing. The calories show after saving, with the coach one tap away.
- Calories now leave out what the body burns at rest, by formula and by the coach (ADR-0005 amendment, proposed). Lifting used MET 5 where its Compendium code says 3.5. Older workouts keep their figures.
- The coach's calorie prompt gets speed, intensity and dance share, with guidance for each activity done.
- Migration (additive): `20261230170000_fitness_cardio_details` (8 pgTAP tests). Checked in Chrome at phone size, light and dark, on sample data; not on a real phone or in Glass.

## 2026-12-30 — Calendar guardrails, PR 4: events past midnight

- A timed event also shows on a later day when it still runs after 6am there, as "until 10am" (G6): Agenda, Week, Month, the phone summaries, Ask and the hub's Next 14 days. A 2am ending stays on its own night. On a day it runs right through it says "until Sun 10am". No migration.
- A repeat still running in the morning opens, and is taken out, by the night it started.
- The screens and the summaries work the days out separately; one table of cases now runs both. `timedPartsOn` is ready for the desktop Week.
- Test only: Wedding's seating end-to-end test waits for "is at" before it reloads. It could reload before the seat was saved and then needed a second try.
- That was the last of the four guardrails PRs; the desktop layouts come next.

## 2026-12-30 — Calendar guardrails, PR 3: no edit written over, nothing typed lost

- A save sends the event as it was opened; if the other person changed it since, nothing is written (G2). The sheet stays open, lists theirs and yours, and offers Use the latest or Keep mine. Deleted meanwhile: Add it again or Close. Taking out one day can no longer undo the other person's edit. No migration.
- Closing the event form over something typed asks first (G5), with Wedding's question, now shared as `UnsavedChanges`. Wedding's markup and classes are unchanged.
- The event sheet was one file of 480 lines: the form, its rules and the editing are now files of their own.

## 2026-12-30 — Calendar guardrails, PR 2: an open calendar stays fresh

- Calendar reads again when you come back to it, when the connection returns, and every 3 minutes while it is on screen (G1); the hub's quick add on return. A change made here is never undone by a read, and a failed read says nothing. No migration.
- Shared `useRefreshOnReturn` (`src/lib/ui`), ready for Money, Macros and Fitness.
- The event sheet now belongs to the screen, not to a day's list, so an open form stays when that day empties; after moving an event to another day, the sheet stays open too.
- Fixed on the way: a new household's very first open showed no badges until a reload (React reused the read from before they were made). It made one end-to-end test fail its first try on every run.

## 2026-12-30 — Calendar guardrails, PR 1: delete the right day, always with Undo

- Plan: `docs/handover/2026-12-30-calendar-guardrails.md`, four PRs; this one is G3, G4 and G7. No migration.
- "Delete this one" on an all-day repeat took out the first day of the series; it now takes out the day tapped, and the sheet's When shows that day.
- ✕ on a repeat asks: just this one (with its date), the whole series, or Cancel. "Cancel gym" says every repeat goes. "Delete this one" and saving an edit both give Undo.
- Shared: a message's button can be pressed while a sheet is open, and the sheet stays open. Before, the page under a sheet was switched off, messages included.

## 2026-12-29 — Glass in every app

- The style picked in the hub's Settings now covers all six apps too, on laptop and phone (ADR-0026, proposed). Classic looks as before. Apps keep their accents, charts and fonts; sheets stay solid; phones get plainer glass.
- One backdrop in the root layout carries on from screen to screen. In Glass the slim rail replaces the sidebar, with Wedding's pages in a panel that folds, and one light or dark choice covers everything. No migration.
- Clean-up first: `AppPage`, `AppTabBar`, `Card`, `StatTile`, `ProgressBar`, `Select`, `Textarea` and `useIsInBrowser` replace the copies each app had.
- Checked in Chrome: every page and 50 sheets and states in both styles, light and dark, laptop and phone; Classic compared picture by picture; contrast over the backdrops; 360 to 1920 px. Not checked: real phones, Safari.
- The end-to-end tests have a second fake person, so switching the look does not change it for the others.

## 2026-12-28 — Our Hub: a home of widgets, in Classic or Glass

- The home page is a grid of widgets that apps export (ADR-0025). Edit home adds, removes, moves and resizes them, separately for laptop and phone; someone who never edits keeps the page as it was, with real events in place of the two samples.
- Settings: Classic or Glass per screen, four backdrops, what falls. Widgets: add to Calendar, next event, next 14 days, countdown, calories left, two 7-day graphs with the other person on a switch, card check, mood, focus timer, Ask, a link per app.
- Migrations (additive): `20261228120000_core_add_hub_prefs` (17 pgTAP tests) and `20261228130000_core_add_moods` (14).
- Fixed on the way: Ask found nothing about the other person's training, as their rows were read with the asker's id.
- Checked in Chrome at 360 to 1920 px, both styles, light and dark, text contrast over every backdrop. Not checked: real phones, Safari.

## 2026-12-28 — Tests can no longer commit to the real repo

- A push from a second git worktree gives the pre-push hook `GIT_DIR`, and `scripts/ci-changes.test.ts` passed it to git: "first" and "second" landed on the branch being pushed, the second deleting every file (PR #56, and Money's Cards branch on 28 Dec).
- The hook now clears git's repo variables before the checks, and `withoutGitEnv` does the same for the test and for `changedFiles`. No other test or script calls git.
- Tests: `scripts/pre-push.test.ts`, and a check in `scripts/ci-changes.test.ts` that a repo named by `GIT_DIR` stays as it was. The junk commits already in `main` stay.

## 2026-12-28 — Scheduled jobs: ask once more when the secret key is called too new

- Calendar's half-hourly summary job stopped at 05:00 and 05:30 UTC with "JWT issued at future". It started once Money's card reminders ran in the same second: of the two first requests, one was refused.
- `createAdminClient` now uses `freshTokenFetch`, as the signed-in client has since #95, so every scheduled job waits a second and asks once more. No migration.

## 2026-12-27 — Money: card reminders for both of you

- Both people get a reminder on their Money phones at 9 AM where each is, on a check's day and 3 days later if nobody ticked it off; ticked checks never come up. Late runs still send until 9 PM. Each names whose card it is; one notification a day.
- Migration `20261228110000_money_add_card_reminders` (additive): `money.card_reminder_sends` (one live send per person, check and round; 9 pgTAP tests) and the half-hourly `money-card-reminders` job calling `/api/cron/money-card-reminders`.
- Money saves the phone's time zone on its `core.user_app_prefs` row as it opens; the sender falls back to the Calendar zone, then Singapore. Settings has Reminders with Send a test.

## 2026-12-27 — Money: Cards tab

- New tab Cards (Mine, Us, Split, Cards, Settings): both people's cards with expiry, the day each month to check the bill, the day each year to ask for the fee waiver, terms (https link, notes, last checked) and MCC whitelist and blacklist; "Does a card earn here?" for a four-digit MCC.
- Checks: To check and Coming up (30 days), Done and Undo by either person; bill days past the 28th and 29 February fall back to the month's last day; fee checks stay open 60 days; expiry opens the month before.
- Migration `20261228100000_money_add_cards` (additive): `money.cards`, `card_mcc_rules`, `card_checks`. Both see everything; only the holder changes a card and its lists (RLS, 30 pgTAP tests). Never a card number: four digits at most, and text that looks like one is refused.
- Not yet: phone reminders (next PR), ranking cards by caps or mile value, Hub Ask reading cards.
