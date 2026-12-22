# Progress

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
