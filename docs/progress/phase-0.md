# Phase 0 progress (archived)

Older entries from `PROGRESS.md`, oldest last.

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

## 2026-12-27 — Faster opens: sign-in keys built in

- Every newly started server fetched Supabase's public sign-in keys before it could answer, once in the proxy and once in the page: about 0.5 s of each open after a break (Supabase logs, 27 Dec).
- `next.config.ts` now reads the keys once per build; `readClaims` (`src/lib/supabase/read-claims.ts`) checks tokens with them in all four places. An unknown key, or a build without them, fetches as before.
- To do after revoking a key in Supabase: redeploy. No database change.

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

## 2026-12-21 — Aligner: photos from the album

- Aligner's photo sheet has an Album button under each angle (camera still opens when the photo is tapped), like Macros' Choose photo.
- An album photo taken on an earlier day offers to save a new week for that day (Use … / Keep today); a saved week keeps its day.
- Shared: the EXIF date reader moved to `src/lib/photo/photo-taken-at.ts`, and the hidden photo input to `src/lib/ui/photo-file-input.tsx` (Macros uses both). Macros' picker got its missing tests.

## 2026-12-21 — Wedding: decisions accepted, Groups screen, old group answers dropped

- ADR-0018 (guest page) and ADR-0019 (dinner plan) accepted by Deon; ADR-0018 now says where the secret key lives and how it could leak.
- Guests → Groups: every group with its people count; add, rename, mark circle or role, delete (its people stay on the list). VIP is a role in the sample data; on the live list it's Deon's to mark.
- Migration `wedding_drop_invite_answers` drops `invites.attends_church`, `attends_dinner`, `rsvp`, `dietary`, `dietary_other` and the backfill function; it refuses if any live group still holds an answer (none did on 21 Dec). pgTAP 006.
- Checked: pgTAP wedding 001–006 and vitest pass locally; build and e2e not run here (fonts offline). Plan: `plans/2026-12-21-wedding-adrs-groups-and-cleanup.md`.

## 2026-12-20 — Wedding: dinner plan

- Guests tab has a Dinner plan view: headcount against the dinner limit (new `settings.dinner_pax_limit`), one tap per person between Dinner, Maybe and Church (`guests.dinner_undecided`, ADR-0019 proposed), filters by side, group and same name, move a whole group or a selection, rename, groups and "Same person" merge, and quick add for pasted names.
- Groups are the existing `categories` / `guest_categories`, now read by the planner. Settings has the dinner limit.
- Deon's and Ash's lists loaded into production with a script outside the repo (names stay out of this public repo). Migration `20261220110000_wedding_dinner_plan`, pgTAP wedding 005.

## 2026-12-20 — Wedding: guest page at /rsvp, per-person answers

- Guest page (ADR-0018, proposed): each guest opens their own page with a code we type; RSVP yes/no/maybe per person for their whole group, check-back month for a maybe, songs, our story, "check back later" parts, welcome back on return. Only through `wedding_public` functions as `anon`; ten wrong codes in 15 minutes lock a client out; answers close after the reply-by date.
- Planner: church, dinner, RSVP (with maybe) and dietary moved onto each person (ADR-0011 amended); groups show "Mixed" and the check-back month. New tables for categories, templates, placeholders, answer history, sessions, visits, songs, page sections and story.
- Test guests (TestFamily1, TestClose1, TestFriend1) in sample mode and via `wedding.seed_test_guests()`; guest list import from one CSV (`pnpm import:wedding-guests`).
- Checked: pgTAP wedding 001–004 and vitest pass locally; the build and the guest page e2e couldn't run here (fonts offline; e2e needs a deployed site). Plan: `plans/2026-12-20-wedding-guest-page.md`.

## 2026-12-17 — Feedback round: presets, follow-ups, Aligner goal line, Gym alerts hint

- Feedback: a new note starts as a Bug with the Bugs filter on, and on the app picked in the hub's filter. Done notes have **Not fixed yet** (`follow_up` status, `follow_up_note`), back in Open with what was tried and what is still wrong, also in Generate prompt. Migration `core_feedback_follow_up`, pgTAP 011.
- Aligner: the dashed goal line and the bars now share one plot; day names moved below, so bars no longer sit about 20 px too high.
- Gym: the rest banner says when this phone has rest alerts off (production: alerts sent, 0 phones signed up), with a link to Me; Add exercise lists the most-done exercises first.
- Checked: both of you already see each other's notes. Planks (timed sets) parked in the roadmap for a data-model choice. Plan: `plans/2026-12-17-feedback-round-17-dec.md`. Notes stay open with a remark until Deon has tested each fix.

## 2026-12-17 — Macros: open a day from Week, square thumbnails, change a meal's photo

- Week days open that day on Today (`/macros?day=`), with Back to today; the arrows keep the address in step.
- Square thumbnails: middle of the photo, framed on the food by the AI (`foodBox` from the same estimate call), or dragged and zoomed with Adjust thumbnail. Each photo gets its own file id.
- Meal sheet: add or change the photo, Count again with AI, and the % eaten slider is back. Photos tab is picture only; Today's rows show thumbnails.
- Plan: `plans/2026-12-17-macros-day-nav-and-thumbnails.md`. No migration.

## 2026-12-16 — Feedback round: Macros photos, Gym logging, backlog, Home button

- Feedback: Backlog status (own tab, left out of Generate prompt) and screenshots on notes (`feedback-photos`). Shared `src/lib/photo` for shrinking and buckets.
- Macros: AI sizes the portion from the photo (hand for scale); "How much did you eat?" slider replaces S/M/L; choose photos from the library (photo date offered); Photos tab; tap a Week day to log; Gym burns in a calorie bar (`core.activity_burns`, ADR-0017).
- Gym: sets save on the phone first and sync in the background (ADR-0016); tap a set to edit; one exercise open, others folded; rest chips remembered per lift with push at rest end (10-second job); muscle groups (Chest) and equipment.
- Shell: All apps is now a house button on the left edge of every app. Migrations 2026121610–13; pgTAP 008–010, macros 002, fitness 002–003.

## 2026-12-15 — Faster opening: server loads and the household in the token (#85–#94)

- ADR-0015 (proposed): the Custom Access Token hook `core.custom_access_token_hook` puts `household_id` in the token, and `getViewer()` reads it, with one membership query when it is missing.
- `getHubContext()` reads members, names, colours and theme choices once per request; each app's layout loads its first screen on the server inside `AppFrame`.
- Every app saves changes in the background after updating the screen. Functions run in Tokyo (hnd1).
- Open: the hook still isn't adding the claim for either of us (16 Dec); PR #95 (retry a just-renewed sign-in) waits on Deon.

## 2026-12-15 — Light and dark in every app

- Calendar, Gym, Macros, Money and Wedding Planner now use `light-dark()` pairs, so the sun and moon pill switches each of them, and each has "Follow my phone" in Settings.
- Gym has a new light look (pale green page, white cards, lime buttons, dark lime for lime text). Calendar's main buttons are soft pink in both modes, and its pill sits in the header row. Wedding has sand cards in light and a deeper dark. Money keeps teal, plum and blue per view in both.

## 2026-12-15 — Light and dark: the sun and moon pill

- Every app and Our Hub now have a pill at the top right: sun on the left, moon on the right, one tap switches that app between light and dark for you. Until the first tap it follows the phone. Screens leave room for it at the top.
- Settings' Appearance is now one "Follow my phone" switch, in Aligner and the Hub's Settings. ADR-0012 amended.

## 2026-12-14 — Our Hub: Ask knows who is asking and reads both aligner treatments

- Ask's answer prompt now names the person asking and the other person in the household, so "my" and "Ash's" mean the right person. Names come from the profiles; without them Ask says it doesn't know who is asking.
- Aligner's two reads return the asker's treatment and the other wearer's, each labelled (ADR-0013), so Deon can ask about Ash's aligners. Prompt version `2026-12-14.2`.

## 2026-12-14 — Our Hub: Ask saves each person's chats

- Ask now saves every chat, private to the person asking (ADR-0014, proposed). A chat gets its own address (`/ask/<id>`) after the first answer, so a reload keeps it; Past chats (`/ask/history`) lists them to open, rename or delete with Undo.
- A question the AI couldn't answer stays in the chat with "Try again". Follow-ups take earlier turns from the saved chat, not from the phone.
- Migration `core_add_assistant_history`: `core.assistant_sessions`, `_messages` and `_runs` (each attempt's status, failed step, reason, reads and timings, never the data read). pgTAP `006-core-assistant-history`.

## 2026-12-14 — Feedback: Generate prompt on the hub

- "Generate prompt" opens a picker of every open note, grouped by app with Idea and Bug badges, all ticked, with Select all and Select none, a count and a preview. Copy prompt copies a prompt to paste into an IDE agent and changes no note.
- The template is `buildFeedbackPrompt` in `src/lib/feedback/feedback-prompt.ts`: bugs first, then ideas, each with a ref to close it by, then the house rules and how to work.

## 2026-12-14 — Aligner: your own tracker first, with a switch to the other wearer's
- Aligner opens on your own treatment and, when the other person has one too, shows a You / <name> switch at the top; theirs is view only (banner, changes hidden, Settings closed). With none of your own, the start-or-view choice stays.
- New shared `PersonSwitch` in `src/lib/ui` for the other apps. ADR-0013 (proposed) sets who sees whose data in every app and in Hub Ask.
- Sample data: the other wearer's rows now have their own ids, and a `both` start holds both treatments.

## 2026-12-14 — Feedback: open a note, close it with a remark

- Tap a note on the hub or in an app's Settings to see it in full. Close it as Done (remark optional) or Won't do (remark needed); the note then shows who closed it, when, and the remark. Reopening keeps the remark for the next close.
- The hub and each app's Settings share one board: Open and Closed tabs, Ideas and Bugs filters, and Idea and Bug badges with their own icon and colour. An app's Settings reads only that app's notes and shows five with "Show all".
- Migration `core_feedback_close_remarks` adds `close_remark` and the `wont_do` status, with pgTAP `005-core-feedback-close`.

## 2026-12-14 — Calendar: daily summaries on the phone
- Today's plans at 7:30 AM and the next 7 days at 9 PM (Singapore), to each member's Calendar phones; nothing is sent on an empty day. Turned on per phone in Calendar Settings, with a test button.
- Migration `calendar_add_summaries`: `calendar.summary_sends` (one send per person, summary and day) and two pg_cron jobs calling `/api/cron/calendar-summary/[kind]`. pgTAP `002-calendar-summaries`.
- The old deashcal data import is a one-off SQL script kept outside the repo (event titles are personal); Deon runs it.

## 2026-12-14 — Aligner: AI compare of two weeks (Ash's idea)
- Compare has "Compare with AI": one Gemini call reads both weeks' photos (every angle in both) and gives a summary, notes per angle marked clear, slight or hard to tell, and photo caveats. Observations only, with a fixed line to ask the orthodontist.
- The server loads the photos itself from the two check-in ids. Results are saved in `aligner.photo_comparisons` (one per pair, "Run again" soft deletes the old one); any household member can run it, the viewer too.
- Migration `aligner_add_photo_comparisons`, pgTAP `005-aligner-photo-comparisons`. Side-by-side layout and the blank-Compare fix went in first (#67).

## 2026-12-14 — Aligner: light or dark in Settings

- Settings has Appearance: Light, Dark or Match phone, saved per person for Aligner (ADR-0012). The lilac and peach colours for both modes are now `light-dark()` pairs in `aligner.theme.css`; the values are unchanged.

## 2026-12-14 — Shell: light, dark or match phone, per person per app

- New `src/lib/theme`: each person picks Light, Dark or Match phone for each app (`<ThemeEntry />` in an app's Settings). Saved in a new `theme` column on `core.user_app_prefs` (migration `core_add_theme_choice`, pgTAP `004-core-theme-choice`), with a copy on the phone so the page paints in the right colours (boot script in the root layout).
- Shared tokens and the Hub's theme now use `light-dark()` pairs; `data-theme` on `<html>` forces one mode. Other apps still follow the phone until they move to pairs. ADR-0012.

## 2026-12-14 — Wedding Planner: saved to Supabase

- The screens read and save the household's planner through server actions when Supabase is set up, and keep using sample data in the browser otherwise. Rows map to the `wedding` schema; removing anything only marks it deleted.
- Deon added `wedding` to the exposed schemas (Supabase Data API settings) on 2026-12-14, so the hosted app can read it once deployed.

## 2026-12-14 — Wedding Planner: Seating, Expenses, Vendors and Settings

- Seating seats guests at tables and edits a table; Expenses shows the budget, payments due soon and every payment by category; Vendors shows what each has been paid and what is next; Settings sets the date, budget and seats per table, and can reset the sample.
- All on the sample planner in the browser, with a test for each screen and helper.

## 2026-12-14 — Aligner: tray history and Progress wording (Ash's feedback)
- Past days showed today's tray under the date ("week 1, tray 2"). Each tray change is now kept in `aligner.tray_changes` (added at setup and on every "Start tray N", wearer-only writes), and a day shows the tray in at its end. Week still counts from the start.
- Migration `aligner_add_tray_changes` backfills tray 1 from each treatment's start and the tray in use from its start. pgTAP `004-aligner-tray-changes`.
- Progress: "This tray" heading is smaller; "Keep 1 more day" is now "Keep 1 more week" and adds 7 days.

## 2026-12-14 — Aligner: view the other wearer's progress, read only
- With no treatment of your own, Aligner Tracker offers "Start your own" or "View <name>'s progress". Viewing shows Today, Photos and Progress with a "View only" banner and no way to change anything; Settings stays closed.
- New `getSharedOverview` use case and `SharedTreatmentRepository` (another member's live treatment, name from `core.profiles`).
- Migration `aligner_wearer_only_writes`: only a treatment's wearer can add, change or soft delete it, its breaks, check-ins and photo uploads. Before this any household member could. pgTAP `003-aligner-view-only`.

## 2026-12-14 — Wedding Planner: Home, Guests and To-do
- Home counts down to the day and says where guests, seating, expenses, vendors and to-dos stand. Guests lists invites with filters, RSVP totals and a quick editor; Add guest takes each person on an invite. To-do adds, ticks off, renames and removes tasks.
- The screens run on the sample planner in the browser through a store like Macros'; nothing is saved until the app is connected to Supabase.

## 2026-12-14 — Wedding Planner: rules and sample data
- Domain rules for invites, guests, tables, payments, vendors and to-dos, with the counts Home shows. Use cases keep a guest's seat when their name changes, unseat guests when an invite stops coming to dinner or a table loses seats, and refuse a full table.
- A made-up sample planner, 142 days from the wedding, runs on memory repositories until the screens move to Supabase.

## 2026-12-14 — Wedding Planner: database
- New schema `wedding` with seven tables: settings, invites, guests, tables, vendors, expenses and to-dos, each with household RLS, soft delete and no DELETE grant. ADR-0011 (proposed) explains invites holding guests.
- pgTAP tests cover each table's checks, the partner sharing the plan, no hard deletes, and an outsider seeing nothing. Deon adds `wedding` to the Data API's exposed schemas before the app can use it.

## 2026-12-14 — Wedding Planner: first step
- New app `wedding` from Deon's design: its sage and cream look (light and dark), its fonts, install icons, and a bottom tab bar for Home, Guests, Seating, Expenses, Vendors and To-do.
- Settings opens from the gear on Home and holds the Feedback note for Our Hub. The other screens say "Coming soon" until their steps land. No database yet: the `wedding` schema comes next.

## 2026-12-14 — Aligner reminders at 30 and 60 minutes
- Aligner Settings has a Reminders section: the wearer turns on notifications for the phone (from the Home Screen icon on iPhone) and can send a test.
- Supabase checks every minute (`pg_cron`, `aligner.has_due_reminder()`) and only calls `/api/cron/aligner-reminders` when a break needs one. The route claims each reminder in `out_breaks` (`reminded_30_at`, `reminded_60_at`) before sending, so none goes twice.
- Works once the VAPID keys are in Vercel, the Vault secrets are saved and the app is deployed.

## 2026-12-14 — Shared phone notifications (web push)
- `src/lib/push` lets any app sign a phone up for notifications from its Settings (`<PushEntry>`), keeps one row per phone in `core.push_subscriptions` (private to its owner, soft delete), and sends to a person's phones, dropping ones the push service says are gone.
- `public/push-sw.js` shows each push and opens the app when tapped. `src/integrations/push` sends with the `web-push` package (new dependency, ADR-0010).
- Vercel Hobby runs cron once a day, so Supabase `pg_cron` will call our cron routes every minute through `core.call_cron_route`, using the site address and `CRON_SECRET` kept in Supabase Vault. Aligner's 30 and 60-minute reminders come next.

## 2026-12-14 — AI failures now say why
- Deon saw no AI replies. Both model names were checked against Google's model and pricing pages: they are current, stable and free, so they were not the cause. `gemini-3.1-flash-lite` is added as a third fallback.
- A failed call's `detail` now names each model tried, its HTTP status and Google's own reason (key masked), and a refused key (401/403) stops at the first model. Every app already logs `detail`, so the next failure shows its cause in Vercel's Logs.

## 2026-12-14 — Feedback notes in Supabase (#24)
- Notes now save to `core.feedback` through server actions, so both members see every note on any device, each marked with who wrote it; the hub reads again when the app comes back on screen.
- Each app's Settings lists its open notes. Notes kept in a browser before this move into the database on first open, once. No migration: the table's RLS already shares notes across the household.

## 2026-12-14 — New names and captions on Our Hub
- Deon's words for each tile: Aligner Tracker, Calendar (was deashcal), Fitness (was Gym), Macros and Money, each with a new caption. Slugs, routes and schemas are unchanged.
- Short names under the install icon: Calendar and Fitness now match their new names; Aligners, Macros and Money stay.

## 2026-12-14 — Sample app removed
- The Sample mini-app (a placeholder that only showed per-app theming) is gone: its folder, its route, its registry line and its theme import. It had no database schema, so no migration.
- The shell's end-to-end tests now open Gym instead, and a few unit tests that borrowed the name `sample` now use Aligner Tracker. `pnpm new-app` is unchanged: it copies `templates/app/`, never Sample.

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

## 2026-12-12 — Money: screens on sample data
- Mine, Us, Split and Settings screens with a bottom tab bar, running on sample data in the browser.
- Sheets to add and fix charges, sort a charge into a category (and remember the merchant), shared bills with four ways to split, settle up, pots, and categories with budgets.
- Tests for every component, hook, screen, use case, the container and the sample data.

## 2026-12-12 — Money: schema and domain
- New `money` app from Deon's design (Mine, Us, Split); money rules in `domain/` with tests: amounts, splits, balances, receipt split with service and GST, pots, CSV statements, tips.
- Schema `money` with private Mine rows (`owner_id`, ADR-0008, accepted 2026-12-13) and pgTAP tests that the partner cannot see or change them. Applied to production when this merges.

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

## 2026-12-12 — Database
- `core` schema, household RLS, soft delete, pgTAP tests; migrate workflow. Not yet applied to production.

## 2026-12-12 — Test tooling and CI
- Vitest, Testing Library, Playwright, pgTAP, each with one passing test; CI workflow.
- No Docker images in the cloud workspace: database tests run only in CI.

## 2026-12-12 — Repo setup
- Next.js 16 + TS strict + Tailwind 4 + shadcn (configured by hand; ui.shadcn.com was blocked).
- ESLint: no `function`, layer and cross-app boundaries. Prettier. Docs copied into `docs/`.
- Real `pnpm build` not yet run: Google Fonts is blocked in the cloud workspace (passed with fonts stubbed).
- ADR-0003 accepted, ADR-0004 file names. Next: test tooling and CI.
