# Progress

## 2026-12-21 — Our Hub: Ask reads all six apps

- Ask now reads Calendar, Fitness, Macros, Money and Wedding Planner as well as Aligner, through each app's `server/<slug>.assistant.ts`, listed in `src/apps/assistant-sources.ts`. What each reads is in `src/lib/assistant/README.md`.
- Scope is ADR-0013's: both people's data, labelled `asker` / `otherPerson`, for Aligner, Fitness and Macros; every event for Calendar; everything for Wedding; for Money only the asker's own Mine plus Us. Money's tests feed the summary the other person's rows on purpose to prove they never appear.
- The answer prompt says the other person's Mine is private (prompt version `2026-12-21.1`). The empty Ask screen shows one question from each of four apps. Reads write nothing and send no ids, notes, photos, phone numbers or guest codes.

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
