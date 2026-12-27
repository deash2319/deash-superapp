# Progress

## 2026-12-27 — Release review: 18 bugs fixed across five apps

- Shell: `useOneAtATime` (a second tap on a save button does nothing) and `useToday` (the day moves on after midnight in an app left open), used by Aligner, Fitness, Macros, Money and Wedding.
- Aligner saves the real time of a tap, and Ask uses the wearer's day. Wedding matches people by id and keeps answers given meanwhile. Fitness can finish an old workout, says when it is offline and keeps every set.
- Money: rules without booking codes, card bills left out of the bank side, itemised bills keep their items, payments and pots can be removed. Calendar: a busy week's summary goes out, nights past midnight, ranges over new year, more than 1,000 events, whole days the same in every time zone.
- Migration `20261227150000_core_add_app_time_zone` (additive): each person's time zone, and a half-hourly job, so summaries come at 7:30 AM and 9 PM where they are. The two older summary jobs go in a later cleanup (TODO).
- Not checked here: phones and local e2e (no browser in this workspace).

## 2026-12-22 — Wedding on desktop, PR 5: Expenses, Vendors, Home, To-do, Settings

- Hooks `use-wedding-expenses`, `use-wedding-vendors`, `use-wedding-home`, `use-wedding-todos`; each screen draws a phone view (markup unchanged) or a desktop view. `WeddingDesktopPage` frames the desktop screens.
- Expenses and Vendors: a table each, with the form in the side panel; `WeddingExpenseForm` and `WeddingVendorForm` take `onDone` and `onDirtyChange`, and `/wedding/expenses/<id>` and `/wedding/vendors/<id>` open the panel on desktop. Home: the countdown band and a card per part, no gear (Settings is in the sidebar). To-do: the add line always there, To do and Done side by side. Settings: the planner form beside Feedback and the sample data.
- The 22 Dec desktop handover is done (PRs #122 to this one). No database change; e2e unchanged.

## 2026-12-22 — Wedding on desktop, PR 4: Seating

- Hook `use-wedding-seating.hook.ts` (totals, not seated yet, the guest picked, `seat`); the phone's sheet and the desktop cards both seat through it. Phone markup unchanged.
- Desktop: not seated yet on the left, table cards in a grid, "Seat … here" on tables with room and "Full" on the rest, Escape or the name again cancels; the table form opens in the side panel. `WeddingTableForm` takes `onDone` and `onDirtyChange`; `/wedding/seating/<id>` opens the panel on desktop.
- e2e: the desktop project adds a table with the button and seats from the card; the reload checks are the same for both. No database change.

## 2026-12-22 — Wedding on desktop, PR 3: Guest list and Groups

- Side panel for forms (`wedding-side-panel.component.tsx`, `use-wedding-side-panel.hook.ts`): Close, focus to the heading and back to the row, the unsaved-changes question (R7). `/wedding/guests/<id>` and `/new` open the list with the panel on desktop (R6).
- `WeddingGuestForm` and `WeddingGroupEditor` are components of their own with `onDone` and `onDirtyChange`; `WeddingFormFooter` has a panel placement.
- Guest list: hook `use-wedding-guest-list.hook.ts` (filters, counts, quick save); desktop table with Church and Dinner selects that save at once, busy while saving or while the form holds typing, back to the saved answer if refused. Groups: hook, table and editor in the panel. Phone markup unchanged.
- e2e: the desktop project adds a guest with the "+ Add guest" button. No database change.

## 2026-12-22 — Wedding on desktop, PR 2: Dinner plan

- `use-wedding-dinner-plan.hook.ts` holds the dinner plan's state and actions; `WeddingDinnerPhone` is the old markup unchanged, `WeddingDinnerDesktop` the three-column view, picked by `useWeddingIsDesktop` (1024 px).
- Desktop: filters column from 1400 px, a table per group with tick boxes and a bulk bar, sticky right column with headcount, waitlist and overdue seats, or the person (focus moves to them and back), or quick add.
- Shell: a screen marked `data-desktop` gets the full width; the bottom bar and its padding go from 1024 px. Pax meter, waitlist, overdue seats, quick add and guest views take a `className`.
- Tests run as a 390 px phone (`test/setup.ts`), since jsdom answers width queries for 1024 px; `test/desktop-window.ts` stubs a wide window. No database change.

## 2026-12-22 — Wedding on desktop, PR 1: shared sidebar

- From 1024 px a sidebar beside every app and the hub: Home, Ask, the apps, Feedback, Settings; the open app's tabs sit under it, indented (`src/lib/ui/app-sidebar.tsx`, new `src/app/(apps)/layout.tsx`). Folds to icons; the choice is kept in this browser, and it starts folded below 1280 px.
- Tabs as data: `AppManifest.tabs`; Wedding's six in `WEDDING_TABS`, read by the bottom bar and the sidebar (plus Settings). Other apps show as one line.
- Fixed bars and sheets sit beside the sidebar (`--sidebar-room`); All apps is phone-only. The three sidebar tokens moved to `:root`. ADR-0021 proposed. No database change.
- Not checked here: screenshots and e2e (this workspace has no browser to run). PRs 2 to 5 next.

## 2026-12-22 — Open feedback, PR 4: feedback form and Settings

- Feedback: Edit note changes a sent note's words, Idea or Bug, and remark (`editNote`, action `edit`); open and parked notes show their remark on the card and in the sheet. No schema change.
- Settings: the Appearance card ("Follow my phone") is gone from every app and the hub; the pill keeps what was last picked. `ThemeEntry` deleted; ADR-0012 amended.
- Open feedback plan done: Aligner #118, Macros #119, Fitness #120, this PR. Not deployed.

## 2026-12-22 — Open feedback, PR 3: Fitness

- Timed exercises (planks): `exercises.measure` (`reps` or `time`) and `lift_sets.duration_seconds`, additive migration `20261222120000_fitness_timed_exercises` with pgTAP 004. ADR-0005 amendment (proposed).
- A timed exercise logs seconds with a Time stepper; chips read "45 s", the best is the longest hold, no weight suggestion, kept out of the weight chart. Library: Plank, Side plank, Wall sit, Dead hang are timed; new exercises can be.
- Add exercise: Muscle group and Equipment chip rows have visible headings.
- Rest alerts on iPhone: nothing to build (Web Push is the only way iOS allows); waiting on a real rest to try.

## 2026-12-22 — Open feedback, PR 2: Macros

- Estimate prompt works item by item: each part's weight in grams, its calories as eaten, the hidden calories (oil, gravy, coconut milk, sauces, drink sugar), then the sum. Items show their grams in the sheet.
- Add several photos (up to 10) from the log sheet: each is counted in turn with its name, numbers and a meal from when it was taken; More changes one, Save all logs the ready ones. `PhotoFileInput` takes `onPickMany`.
- No database change. Not checked here: real photos on a phone (no browser in this workspace).

## 2026-12-22 — Open feedback, PR 1: Aligner

- Plan for all 18 open feedback notes in `plans/2026-12-22-open-feedback.md` (8 already fixed in #101, #103, #104; 10 in four PRs).
- Today: the week strip follows the day on screen, so the day arrows move it a week at a time.
- Progress: a tray in Your trays opens View week or View month, which switches the wear card to that tray's first week or month.
- AI compare: the reading adds "How the alignment changed", points read across all views; the prompt asks for upper and lower teeth, midline and bite. Old readings load without it. No database change.
