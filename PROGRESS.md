# Progress

## 2027-01-02 — Places, PR 4: approving what Claude saved

- Places opens on New: each waiting place with its cover, area and price, what Claude was unsure of in orange, Approve on each and Approve all, with Undo. Tapping one opens its photos and every field.
- Hours are typed as people say them ("8am–2:30pm, 6pm–10pm", "Closed"). Anything that cannot be read is pointed at, never saved as something else.
- Our Hub Ask reads approved places. Checked in light and dark at phone size with made-up places, and in a browser test; not on real phones.

## 2027-01-02 — Places, PR 3: saving from a Claude chat

- Claude can find, save and correct a place and add its stills (`find_place`, `save_place`, `add_still`, `update_place`), as the person whose Claude it is. Nothing it does approves or deletes.
- The same reel twice is one place, a reel with two outlets is two, and a wrong field is refused by name.
- The skill's master copy is `docs/skills/save-place/SKILL.md`. Whether stills can leave a chat is untested until the connector is live; there are two ways, and the app as a third.

## 2027-01-02 — Claude's connector

- Claude can connect to the superapp at `/api/mcp`, signed in as whoever allowed it, with a short list of tools and none that deletes (ADR-0035, proposed). One tool so far, `who_am_i`.
- The database holds it to Places: `gate.limit_connectors` runs before every Data API request of every app, and a storage policy says the same for photos.
- Signing in from a link now keeps what follows the `?`.
- Not tried with the real Claude or Supabase's OAuth server. Migration: `20270102190000_core_add_connector_gate`.

## 2027-01-02 — Places, PR 1: tables, rules and address lookup

- Places (`pins`) is where we want to eat and go, saved from reels through Claude and approved in the app (Deon's design of 2 Jan; ten PRs, ahead of the roadmap's order at his request).
- Nothing shows yet: ten tables, 34 Singapore areas worked out from the map, price tabs in SGD, hours past midnight, and the same place never added twice.
- Addresses come from OneMap and OpenStreetMap (ADR-0034, proposed). The workspace cannot reach either, so live lookups are untested.
- Migration (additive): `20270102180000_pins_init`; `pins` must be added to the exposed schemas in Supabase. Optional: `ONEMAP_EMAIL` and `ONEMAP_PASSWORD` in Vercel.

## 2027-01-02 — Nook, PR 2: every screen

- The book app itself: Library as covers or a shelf of spines, adding a book with three to five covers to pick from, a page for each book in its cover's colours, finishing with half stars, stats with a pile of finished books, lists, quotes, and the other person's library to look at.
- Adding never waits: a cover still on its way is filled in after the book is saved.
- Our Hub Ask reads both libraries, without the other person's private ratings and notes.
- Checked in light, dark and Glass at phone and laptop size with made-up books; not on real phones, and not with a live search.
- Second of two PRs, on top of `nook/foundation`. No migration.

## 2027-01-02 — Nook, PR 1: the book app's rules, database and book lookup

- Nook is a book app for both of us (Deon and Ashleigh's designs of 2 Jan): a library each, which the other can read but not change, and ratings and notes with a private switch the database itself keeps (ADR-0032).
- Books and covers are looked up in Open Library, and in Google Books when `GOOGLE_BOOKS_API_KEY` is set. The workspace cannot reach either, so the live search is untested.
- Nothing shows yet: the screens are the second PR.
- Migration `nook_init`, and `nook` must be added to the exposed schemas in Supabase.

## 2027-01-02 — Money: bills in other currencies

- A bill of Us can be paid in yen, ringgit and eleven more. Money shows about what it is in SGD at the day's rate, marked "estimate" until someone types what the card charged; the split keeps its proportion and Settle counts the estimates left (Deon's design of 2 Jan).
- The rates come from Frankfurter: free, no key, and it allows this use. Only currency codes are sent. Not tried against the real service from here; with no answer the form asks for the SGD amount.
- Last of seven steps. Migration (additive): `20270102160000_money_add_overseas_amounts` (10 pgTAP tests).

## 2027-01-02 — Money: shared bills sort themselves

- A bill added to Us without a category gets one a few seconds later, in the background: first as you corrected one like it before, then as Gemini picks from your own list. Unsure leaves it under "Needs sorting" (Deon's design of 2 Jan, ADR-0033, proposed).
- Gemini gets the description and the category names only, with your names and your friends' taken out. Changing a category it chose is remembered for both of you; one that a person chose or cleared is never touched.
- Sixth of seven steps. Migration (additive): `20270102150000_money_sort_bills` (46 pgTAP tests): a trigger, an hourly check and `shared_category_rules`. Not tried with the real Gemini yet.

## 2027-01-02 — Money: small categories with icons, and three views

- Us has two levels of categories: big ones with the budget and usual split, and small ones with an icon in them. A bill can be in either (Deon's design of 2 Jan). Settings adds, moves and deletes them.
- Record shows a month by day, by category or in bubbles, and keeps the last one on that phone.
- Fifth of seven steps. Migration (additive): `20270102140000_money_add_small_categories` (21 pgTAP tests). It adds the starting list beside what you have; Dining goes only if nobody used or changed it.

## 2027-01-02 — Money: Record, Scan and settling up

- The tabs are Mine, Record, Scan, Cards, Settings. Record is Us and Friends; Settle opens every unsettled bill grouped by how it was split, then marks them settled, with Undo (Deon's design of 2 Jan).
- Scan opens on the camera. Say who was there, friends too, and tap who had what: your shares go to Us as one bill, friends' parts to Friends, and both change when the receipt does (ADR-0031).
- Old addresses lead to the new ones. Fourth of seven steps. Migration (additive): `20270102130000_money_add_scans_and_settling` (58 pgTAP tests). A past payment that left you both even settles the bills from before it.

## 2027-01-02 — Money: saved friends, groups and payments

- Friends are saved once and used on every bill, can be the one who paid, and can be in groups. Each bill is its own entry and they net off to one figure per friend (Deon's design of 2 Jan, ADR-0031, proposed).
- Payments are kept one by one, either way, with Undo. The whole amount settles everything; a part shows as Adjustments. A reminder can be changed and copied; the app sends nothing.
- Third of seven steps. Migration (additive): `20270102120000_money_add_friends` (64 pgTAP tests). It turns typed names and running totals into friends and payments, and keeps doing so for the app that is live until the deploy.

## 2027-01-02 — Money: your own colours

- Settings → Colours: one of twelve colours for each part of Money, or a ready-made set. Each of you has your own; light and dark both follow one pick.
- Nobody's colours change until they pick. Over budget stays red, and every colour is tested for readable text.
- Second of seven steps. Migration (additive): `20270102110000_core_add_app_accents` (7 pgTAP tests).

## 2027-01-02 — Money: instant save and the split slider

- A shared bill shows in Us the moment you press Save and is sent behind the scenes. With no signal it waits on the phone and goes once, later; one that is refused stays in the list with all you typed (Deon's design of 2 Jan).
- The split is one bar with a handle that stops at your saved splits, or two exact amounts. The stops are in Settings → Splits and changing one never changes a saved bill.
- First of seven steps of the design. Migration (additive): `20270102100000_money_add_split_presets` (20 pgTAP tests).

## 2027-01-02 — Feedback: grouped by app, without filters

- Feedback is plain rows under each app's name, the app with the newest note first; the filters are gone and the tabs are underlined (Deon chose option 3 on 2 Jan). An app's Settings shows the same rows.
- Editing a remark and then closing the note keeps the new remark. Before, closing put the old one back.
- Health has Feedback, from a button beside the sun and moon; a new note on the hub starts on the app opened last on the device.
- First of three steps of the plan of 2 Jan; the thread of remarks (ADR-0030) is next. No migration.

## 2027-01-02 — Health: Friends on the laptop

- Health has a sixth page, Friends: Fitness's Friends page, one click from the sidebar in Classic and Glass (Deon, 2 Jan). Until now a laptop reached it only through the Fitness tile on Our Hub.
- The same column as on the phone, in Health's own colours, with its sheets on the right.
- No migration.

## 2027-01-02 — Fitness: Friend Card, PR 3: the Friends page

- Friends is a fifth tab: invite a friend or paste their invite, see their training and how close they are to their targets, and choose what they see of you, with a preview of the real card.
- A friend's last card is kept on the phone for two days, so the page opens on it and an app that is down still shows something, with its age.
- Removing a friend asks once and has no Undo, because the keys are wiped.
- Ask and the coach never read friends.
- Third of three PRs. No migration.

## 2027-01-02 — Fitness: Friend Card, PR 2: the route friends' apps talk to

- `/api/friends` answers a friend's key with today's card, and takes invites and goodbyes. Only that path skips the sign-in check.
- Today is worked out where the person is. Totals come from the code Macros' Today uses, and how near the calorie target is goes by calories after exercise, as its bar does.
- Two test apps connect, read, pause, cut the link and go down over real web requests: the brief's own checks.
- Second of three PRs. No migration.

## 2027-01-02 — Fitness: Friend Card, PR 1: friends, invites and what a card may hold

- The rules and tables behind seeing friends' days from their own apps (Deon's brief of 1 Jan, ADR-0029, proposed). Nothing shows yet: the route and the page are the next two PRs.
- A card holds only what is switched on, and only what the apps agreed. Names of workouts that hint at an injury are swapped for a plain one.
- Removing a friend is a soft delete that wipes both keys; the database refuses one that keeps them.
- Migration (additive): `20270102090000_fitness_friend_card` (40 pgTAP tests). It turns on workouts, calories, protein and progress for Deon; everyone else starts with everything off.

## 2026-12-31 — Macros: one button for photos

- Log food has one row inside the words box: a camera icon (instead of Take photo, Choose photo and Add several photos), By hand and Count with AI. The phone's own menu asks camera or library.
- Pick one photo and it stays on the sheet; pick several and Check your meals opens with them already counting. Change photo on a logged meal opens the same menu straight away.
- No migration.

## 2026-12-31 — Macros and Health: missed and half-logged days

- Macros: "Mark skipped" on breakfast, lunch or dinner without food, and "Leave this day out" on finished days, both with Undo. Neither is a food (Deon's note of 31 Dec).
- Health: a small day isn't asked about when its missing meals are marked skipped; a day with only skipped marks waits for "Yes, count it"; every finished day can be left out in History; with fewer than four of a weekday to compare with, a day under half the target is asked about.
- Weeks are compared by the average of the days counted, such as "100 under a day, 3 of 7 days", beside the total: This week, Trends and History. Macros' Week and Ask leave out the same days.
- These marks are saved, so phone and laptop agree. Answers kept in a browser until now move over the first time Health opens there.
- Fifth of five PRs for the notes of 31 Dec. Migration (additive): `20261231120000_macros_day_marks` (12 pgTAP tests). ADR-0028 amendment (proposed).

## 2026-12-31 — Fitness: basketball, and the coach on hold

- Basketball is a cardio activity, with the time spent moving (starts at 60%) and the rest counted as standing, as dance does. Other asks for it too, starting at 100%. A session with a name of its own keeps it when it is changed.
- Four hours of a hard game at 60% comes to about 1,037 kcal at 60 kg, not 1,680 (MET 6, 7.5 and 8 from the 2024 Compendium).
- No new Gemini coach features until Claude can connect to the app; the roadmap says what that connection starts with.
- Fourth of five PRs for the notes of 31 Dec. Migration (additive): `20261231110000_fitness_basketball` (7 pgTAP tests). ADR-0005 amendment (proposed).

## 2026-12-31 — Macros and Health: meals in columns, and only food or drink

- Health's History has a fixed column each for breakfast, lunch, dinner and snacks in place of 6am, 12pm and 6pm, and the picked day lists its foods under the same names, without times (two of Deon's notes of 31 Dec).
- Plate or bowl is gone: one "This is a drink" switch, all food on the same plate, and the AI is asked only whether a part is a drink. Older meals saved as a bowl are drawn as plates.
- Third of five PRs for the notes of 31 Dec. No migration. The changed prompt has not been tried with Gemini.

## 2026-12-31 — Health: workouts by week say the whole week

- History's Fitness tab names each row "14–20 Dec" or "28 Dec – 3 Jan", not only its Monday, which read like one day (Deon's note of 31 Dec). The column is wider, so the hills start further right.
- Second of five PRs for the notes of 31 Dec. No migration.

## 2026-12-31 — Calendar: the arrows stay put

- On a laptop, Month and Week have their arrows and the way back to today before the title, so a longer month name no longer moves them and you can click through quickly (Deon's note of 31 Dec). The small month and the phone already kept theirs in place.
- First of five PRs for the notes of 31 Dec. No migration.

## 2026-12-30 — Health: Plan and Body, and into the sidebar

- Plan: your lifts on the left, next week on the right, and a thread from each lift to its day. The coach drafts; drag a thread to another lift, or click, and the weight is worked out again. Naming a sore spot that isn't recorded asks whether to protect it first. The new plan starts on Monday and your plan now stays until then (ADR-0005 amendment, proposed).
- Body: what you trained beside how it feels, what doesn't match, and your injuries over 12 weeks with the workouts that loaded them.
- Health takes Macros' and Fitness's place in the laptop sidebar. Their hub tiles still open them; phones are unchanged.
- Sixth of six PRs. No migration. Checked in Chrome on sample data at 1024, 1280 and 1440 px, Classic and Glass; the coach not tried with Gemini.

## 2026-12-30 — Health: History

- Macros tab: a trail of days, newest first, with every meal drawn as a plate, bowl or glass in fixed colours by kind of food. Search, pick a kind, or see only the days that need a look; fix or add a meal on the right.
- Fitness tab: every workout as hills in the order you logged them, with threads to the next time you did each lift. Four weeks, twelve, or your own dates, or one lift alone.
- Meals from before today have no kinds yet, so they show a question mark until counted again. Fifth of six PRs. No migration.

## 2026-12-30 — Health: This week and Trends

- A new laptop page set over Macros and Fitness, with no data of its own (ADR-0028, proposed). This week is a running total against your calorie target, with last week behind it, and lets you try food and workouts for the days left. Trends shows every day as a knitted patch or one long line.
- Days with nothing logged, or under half the usual, are left out and asked about. Your answers stay in that browser.
- Macros lends its own form for adding food, as a panel on the right.
- Not in the sidebar yet: that comes with the last of the six PRs. No migration.

## 2026-12-30 — Fitness: how your body feels

- Today asks how your body feels: All normal in one tap, or mark muscles on a body map as good sore, too sore, unworked or hurting. One entry a day, saved only when you press Save; injuries stay until you mark them healed. Private: your partner can't see it.
- An injury can be in any muscle now, and limits every lift that works it.
- The coach gets the last week's sets by muscle, and your latest entry if it is recent. The ask sheets list what is sent, with a switch for feelings.
- Third of six PRs for Health on a laptop. Migration (additive): `20261231100000_fitness_body_entries` (25 pgTAP tests).
- Checked in Chrome at phone size, light and dark, on sample data; not with Gemini or on a real phone.

## 2026-12-30 — Macros: what each meal was made of

- The AI now gives every part of a meal a kind of food from a fixed list and what it came in (plate, bowl or drink), and both are saved. A wrong one is fixed by tapping it, and remembered for the next meal of that name. Typed-in foods can say what was in them, optionally.
- Drawn by the new `src/lib/food` (plate, bowl, cup, fixed colours), for Health's History. Second of six PRs for Health on a laptop.
- Migration (additive): `20261231090000_macros_food_parts` (8 pgTAP tests). The new prompt has not been tried with Gemini.

## 2026-12-30 — Glass: an app's pages sit in the sidebar

- In Glass on a laptop, the open app's pages show in the slim sidebar under its icon, always, in place of the panel beside it. Screens get that room back. First of six PRs for Health on a laptop.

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

## 2026-12-30 — Calendar on a laptop, PR 5: public holidays and free evenings

- Singapore's 2027 public holidays, checked against MOM, are named on their day in List, Week and Month, on both the phone and the laptop. They are labels, not events: no clash, count or summary. Settings says how far the list goes; someone adds 2028 when it is announced.
- Settings → Show free evenings marks evenings from 7pm with nothing planned for either of you: "both free" in Week and on a day, a small moon in Month. Off until each person turns it on. A hidden badge's plans still count.
- No migration (the setting's column came with PR 1). That was the last of the five; ADR-0027 is still proposed. Not checked: Safari, a real laptop, phones.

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
