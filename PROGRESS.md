# Progress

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

## 2026-12-27 — Money: collect from friends

- Us has a second view, Friends (`/money/us/friends`): what friends owe each of you, with names typed in, part payments and bills that are all paid. Both of you see and change it (ADR-0024, proposed). It never counts in the balance between the two of you, and the assistant never sees it.
- A repeated save adds nothing twice, and a payment the other of you just recorded is not written over.
- Migration `20261228091000_money_add_friends` (additive): `friend_bills` and `friend_shares`.
- Money has its first e2e test (split by percentage, then collect from a friend). Not checked: phones.

## 2026-12-27 — Money: split by percentage

- Us bills can be split by percentage, starting from the category's usual split (Settings, tap a category). The percentage belongs to a person whoever pays (ADR-0022, proposed). The form shows who will owe whom before saving.
- "All for whoever paid" is now "All for you" and "All for Ash", which keep their meaning when the payer changes; "All for Ash" used to read wrong when Ash had paid.
- Migration `20261228090000_money_add_percent_splits` (additive): the new columns, and Food and Transport in the shared categories.
- Not checked here: phones (no browser in this workspace).

## 2026-12-27 — Release review: 18 bugs fixed across five apps

- Shell: `useOneAtATime` (a second tap on a save button does nothing) and `useToday` (the day moves on after midnight in an app left open), used by Aligner, Fitness, Macros, Money and Wedding.
- Aligner saves the real time of a tap, and Ask uses the wearer's day. Wedding matches people by id and keeps answers given meanwhile. Fitness can finish an old workout, says when it is offline and keeps every set.
- Money: rules without booking codes, card bills left out of the bank side, itemised bills keep their items, payments and pots can be removed. Calendar: a busy week's summary goes out, nights past midnight, ranges over new year, more than 1,000 events, whole days the same in every time zone.
- Migration `20261227150000_core_add_app_time_zone` (additive): each person's time zone, and a half-hourly job, so summaries come at 7:30 AM and 9 PM where they are. The two older summary jobs go in a later cleanup (TODO).
- Not checked here: phones and local e2e (no browser in this workspace).
