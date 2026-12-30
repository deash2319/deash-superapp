# Progress

## 2026-12-30 — Calendar on a laptop, PR 4: dragging

- Drag an event to another day or time in Week, by its bottom edge to another end, or to another day in Month; 15-minute steps, and Escape or letting go outside puts it back. Every move has Undo, and none writes over the other person's edit.
- A repeat asks: just this one (its day is taken out and a copy added, ADR-0027) or every one, past ones too. Monthly and yearly repeats land on the date they were dropped on.
- With the keyboard: hold Alt and press the arrows on an event, let go of Alt to drop it. Each step is read out. No library, no migration, nothing on the phone.
- Not checked: Safari, a real laptop with a trackpad.

## 2026-12-30 — Calendar on a laptop, PR 3: clash hint and badge filter

- A plan at the same time as another says so, "You have dinner at 7pm", in the quick add, the AI's card, the am/pm question and the form, on both the phone and the laptop. It never stops anyone. Yours is compared with yours and the shared ones, a shared plan with everyone's; kiv counts; am, pm and all day don't.
- Tap a badge in the header to hide or show its events. It is not remembered, and a line says who is showing. Names and colours moved to Settings → Badges.
- No migration. Not checked: Safari, a real laptop, phones.

## 2026-12-30 — Calendar on a laptop, PR 2: Week and click to add

- Week on a laptop is seven columns of hours, Monday first, opening at 9am or an hour before the week's first event; what has no hour sits in a row above, and Coming up is on the right. A 2am ending goes on in the next column. No migration.
- Click an empty spot (or drag over it) and the event form opens there; nothing is saved until Save. On the phone, and with a keyboard, Month has Add on this day.
- The week is in the address (`?week=`), and the phone's Week has arrows too.
- Not checked: Safari, a real laptop, phones.

## 2026-12-30 — Calendar on a laptop, PR 1: List and Month

- From 1024 px Calendar's List and Month use the whole width, in Classic and Glass; an event opens in a side panel. Each person can keep the phone view (Settings → Calendar on a laptop). Agenda is called List everywhere.
- Shared for the next apps: `DesktopPage`, `SidePanel`, `useIsDesktop`, `useMinWidth` and `toastWithUndo` in `src/lib/ui`, taken from Wedding, which looks the same.
- Migration `20261230100000_calendar_add_view_settings` (additive): `laptop_layout` and `shows_free_evenings` on `core.user_app_prefs`. It has to run before the app that reads them is live.
- Text on a badge's colour is black or white by contrast, on the phone too. ADR-0021 accepted; ADR-0027 proposed. Not checked: Safari, a real laptop, phones.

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
