# Progress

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
