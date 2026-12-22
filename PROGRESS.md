# Progress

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

## 2026-12-22 — Aligner: smile calendar, this week on Today, tray recap

- PR 2 of the 22 Dec handover. Progress: a Wear time card with Month (opens first) and Week; the month shows each day as a face (grin, smile, sleepy) in its tray's colour on a band, with arrows back to the month treatment started and a legend in the current tray's colour.
- Today: this week's faces above the ring, linking to the month; a calendar day opens on Today through `/aligner?day=`.
- "Your trays" on Progress (days, days on goal, average a day) and a recap sheet before "Start tray N", in place of the confirm box. Five tray colours as theme tokens. No database change.
- Not checked here: screenshots and the 320px width (no build or browser in this workspace).

## 2026-12-22 — Aligner: time out left and "When did you put them back in?"

- PR 1 of the smile calendar handover (22 Dec). Today shows the time out left under the ring, today only, and how far over once it is used up.
- After a break of more than 3 hours, "Put aligners back in" still saves the tap's time, then asks when they went back in (Just now, or pick a time); closing keeps the tap's time; a refused save doesn't ask.
- The calendar, tray recap and time-out rules (`domain/aligner-calendar.entity.ts`) went in as written in the handover, with their tests; the calendar and recap screens are PR 2. No database change.

## 2026-12-22 — Wedding: church and dinner answered apart, dinner waitlist

- Each guest answers church and dinner apart (`church_rsvp`, `dinner_rsvp`, a check-back month each) and can have their own `reply_by`. Seats read the dinner answer only. ADR-0020 proposed.
- Guest page: one block per event; a dinner maybe checks back only up to the reply-by date; someone at church only sees nothing about dinner; people on the waitlist are held.
- Planner: Church/Dinner switches with their own answers, answer chips with counts under the Church and Dinner filters, C and D badges coloured by answer, a reply-by date in Settings. Dinner plan: the maybe reads Waitlist, with an ordered list (Invite gives 14 days, Close makes the rest church only) and overdue seats to keep or release.
- Migration `20261222100000_wedding_event_answers` is additive (copied from the handover); pgTAP wedding 007 passes locally. The old `rsvp`, `check_back_on` and four-argument `save_rsvp` go in a cleanup after the deploy.

## 2026-12-21 — Our Hub: Ask reads all six apps

- Ask now reads Calendar, Fitness, Macros, Money and Wedding Planner as well as Aligner, through each app's `server/<slug>.assistant.ts`, listed in `src/apps/assistant-sources.ts`. What each reads is in `src/lib/assistant/README.md`.
- Scope is ADR-0013's: both people's data, labelled `asker` / `otherPerson`, for Aligner, Fitness and Macros; every event for Calendar; everything for Wedding; for Money only the asker's own Mine plus Us. Money's tests feed the summary the other person's rows on purpose to prove they never appear.
- The answer prompt says the other person's Mine is private (prompt version `2026-12-21.1`). The empty Ask screen shows one question from each of four apps. Reads write nothing and send no ids, notes, photos, phone numbers or guest codes.
- Docs caught up: TODO (done items out, ADR-0013 and 0015 and PR #95 in, Gym → Fitness), the app catalog, CLAUDE.md (ADR list, Ask reads, what "the docs" means), Aligner's README and the new-app README template now have an Ask section.
