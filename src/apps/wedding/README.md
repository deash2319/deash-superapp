# Wedding Planner (`wedding`)

Purpose: plan our wedding in one place: who is invited, where they sit at dinner, what it costs, who the vendors are and what is left to do.
Status: building (on Supabase, not yet deployed)

Wedding Planner is a new app, not a port: it is built from Deon's design (`Wedding planner - screens.html`, eight screens).

## Top tasks

1. Add a group (a person, couple or family) and say for each person whether they come to the church, the dinner, both or neither, with their RSVP.
2. Seat dinner guests at tables and see who is not seated yet.
3. See what has been paid against the budget and what falls due soon.
4. Tick off the to-do list.

## Screens

A bottom tab bar like Aligner's: Home, Guests, Seating, Expenses, Vendors, To-do. Settings (with the Feedback note for Our Hub) opens from the gear on Home on phones, and from the sidebar on desktop. The tabs are `WEDDING_TABS` in `domain/wedding.constants.ts`; the manifest's `tabs` adds Settings, so from 1024 px the shared sidebar lists all seven under Wedding Planner (ADR-0021).

### Desktop layouts (ADR-0021)

From 1024 px a screen with a desktop layout fills the width and the bottom bar hides. Each has one hook of state and actions (`ui/hooks/use-wedding-<screen>.hook.ts`) that a phone view and a desktop view both draw, picked by `useIsDesktop`; the phone markup is unchanged.

- **Dinner plan:** three columns. Filters (whose list, "Same name", groups with counts) are a column from 1400 px and a wrapping row above the list below that. The people are a table per group with "Move all to…", a tick box on every row (no Select button; ticking opens the bulk bar), name, whose list, extra groups, dinner answer, the same-name flag and the plan switch. A sticky right column shows the headcount, then the waitlist and overdue seats, the person picked, or quick add.
- **Forms in a side panel:** `wedding-side-panel.component.tsx` holds a form beside its list, with Close, focus moved to its heading and back to the row, and "You have unsaved changes to …" (Keep editing, Discard) when another row is picked. Picking rows doesn't change the address; `/wedding/guests/<id>` and `/new` open the list with that panel open, and closing it goes back to `/wedding/guests`. The forms take `onDone` and `onDirtyChange`; `WeddingFormFooter` has `placement: 'panel'`. On a phone it ends the form, with Cancel and Save side by side.
- **Guest list:** a table with one row per person (Group, Person, Church, Dinner, Dietary needs); Church and Dinner are selects (Yes, No, Maybe, Waiting, Not invited) that save at once, with a maybe's check-back month under it. While a group saves, or its form holds typing, its selects wait, so a second change can't undo the first; a refused save puts the saved answer back. The group's name opens its full form; "+ Add guest" opens an empty one.
- **Groups:** the "new group" line above a table (Group, Kind, People) in the phone's order, with the group's editor in the panel.
- **Seating:** "Not seated yet" with its count on the left, the tables as cards in a grid (one name per line) in the middle, and the table form in the panel when a pencil is clicked; the three totals sit beside the title. Pick a name and every table with room offers "Seat … here" (the same `seatGuest` as the phone's sheet); full ones say "Full". Picking the name again, or Escape, cancels. `/wedding/seating/<id>` and `/new` open Seating with that panel.
- **Expenses:** the totals beside the title, the due-soon notice and category filters, then a table (What it is for, Category, Vendor, Amount, Status); a row opens `WeddingExpenseForm` in the panel and "+ Add expense" an empty one. `/wedding/expenses/<id>` and `/new` open Expenses with that panel.
- **Vendors:** a table (Vendor, Category, Contact, Paid, Still to pay, Reminder) with `WeddingVendorForm` in the panel; its payments link to Expenses. `/wedding/vendors/<id>` and `/new` open Vendors with that panel.
- **Home:** the countdown across the top, then a card for each part with the phone's line. No gear, since Settings is in the sidebar; "Set the date" stays while there is no date.
- **To-do:** the add line always there, then To do and Done side by side, with progress beside the title. Renaming and Remove stay in the row.
- **Settings:** the planner form in one column, Feedback and the sample data beside it.

| Route                | Screen   | Holds                                                                       |
| -------------------- | -------- | --------------------------------------------------------------------------- |
| `/wedding`           | Home     | the countdown, and a card for each part of the planner                      |
| `/wedding/guests`    | Guests   | invites with Church and Dinner, RSVP and dietary needs; add and edit        |
| `/wedding/guests/dinner` | Dinner plan | everyone sorted into Dinner, Maybe and Church only against the dinner limit; groups, sides, same-name flags, quick add |
| `/wedding/guests/groups` | Groups | every group with its people count: add, rename, mark circle or role, delete (people stay) |
| `/wedding/guests/new`, `/wedding/guests/[inviteId]` | Add guest | name, each person on the invite, Coming to, RSVP, dietary needs, notes |
| `/wedding/seating`   | Seating  | dinner tables with their guests, "Not seated yet", add and edit a table     |
| `/wedding/seating/new`, `/wedding/seating/[tableId]` | Edit table | name, seats, who sits there, default seats for new tables |
| `/wedding/expenses`  | Expenses | the budget bar, payments due soon, payments by category                     |
| `/wedding/expenses/new`, `/wedding/expenses/[expenseId]` | Add expense | what it is for, amount, category, vendor, paid or due date, "due soon" on or off |
| `/wedding/vendors`   | Vendors  | each vendor's contact, deposit and balance, reminders                       |
| `/wedding/vendors/new`, `/wedding/vendors/[vendorId]` | Edit vendor | name, category, contact, phone, notes, and their payments |
| `/wedding/todo`      | To-do    | things to do and things done                                                |
| `/wedding/settings`  | Settings | wedding date, budget, dinner limit, seats per table, and Feedback           |
| `/rsvp`              | Guest page | public: the code box, then the guest's own page (below)                   |

When Supabase is set up, every screen saves the household's planner through server actions (`server/wedding.actions.ts`), like Macros. Without Supabase (local work), the same screens run on sample data kept in the browser, and Settings can reset the sample or start empty.

## Opening Wedding Planner

The layout (`src/app/(apps)/wedding/layout.tsx`) reads the whole household planner on the server with `loadWeddingStart` (`server/wedding.queries.ts`) inside `AppFrame`, in the same request as the hub context (ADR-0015). The store opens on it with no call from the browser. Everything in the planner is shared by both of you and none of it depends on the phone's day, so it needs no time zone. With nobody signed in, no household, or a failed read, it is null and the store loads from the browser as before, with its own error state. The day on screen comes from `useToday`, so a planner left open overnight moves on. Actions take who is signed in and their household from the shared viewer (`getViewer`, via `openWedding`) with no read of their own. After a change the store still reads the planner again, because totals and seat counts are worked out by the use cases.

On Seating, tapping a name under "Not seated yet" picks a table for them; full tables can't be picked. Removing a vendor keeps their payments in Expenses, no longer tied to a vendor.

On Guests, tapping a group opens each person's Church and Dinner, each switched on or off with its own answer under it (ADR-0020), right in the list; "Edit" opens the full form. A group can hold several people (a couple, a family), each with their own parts, answers and seat; with no one listed, the group is one person under its own name. Under All, the C and D badges are coloured by the group's answer to each (yes, maybe, no, waiting; "Mixed" when its people differ, with the words for screen readers). The Church and Dinner filters add a row of answer chips with people counts (All · Yes · Maybe · No · Waiting), and each row's pill shows that event's answer. The summary under the filters gives church and dinner answers on a line each, and a maybe shows the month they asked us to check back. Settings has the shared reply-by date. Dietary needs are one set per group in the planner for now.

## Dinner plan (`/wedding/guests/dinner`, ADR-0019)

Everyone on our lists is invited to the church; the dinner has a pax limit. The Guests tab has three views, Guest list, Dinner plan and Groups, switched at the top. The dinner plan shows:

- **The headcount against the limit:** people in for dinner who haven't answered No to dinner (the church answer never counts), out of `settings.dinner_pax_limit` (set from the meter or Settings). The bar turns amber from 90% and red over the limit; under it, the split by side and what the whole waitlist coming would make it.
- **One tap per person:** each row has Dinner, Waitlist and Church; the change shows at once and saves behind it. Moving someone out of dinner frees their seat and resets their dinner answer. "Waitlist" is `guests.dinner_undecided`; it is never true while `attends_dinner` is. This switch never sets a personal reply-by date, and moving someone to the waitlist clears theirs.
- **Waitlist (ADR-0020):** under the meter, the waitlist in its order (`waitlist_position`), first three with "Show all", and the seats free. People on it are held: their code opens nothing and their group doesn't see them. Invite moves one in for dinner with their own `reply_by` 14 days from today (the app sends nothing; at no seats free it asks first); the arrows reorder; "Close the waitlist" asks, then makes everyone left church only, with 14 days to reply if that is later than the shared date.
- **Past their reply-by date:** dinner maybes and no-replies past their own or the shared reply-by date, each with Keep seat (dinner Yes) or Release (dinner No). Nothing is released by itself.
- **Filters:** Dinner, Waitlist or Church only; Deon's, Ash's or on both lists; any group, or no group; "Same name" for possible duplicates; and a search box.
- **Groups:** people are listed under their first group (`categories` in order), so nobody shows twice; each group can be moved at once with "Move all".
- **Select:** tick people to move them, put them on one side's list, or add them to a group together.
- **A person:** tap a name to rename them, change whose list they're on and their groups, or, for a shared name, "Same person" keeps this one with the other's groups and both sides (the other is soft-deleted, and its group too when nobody is left in it).
- **Add people:** paste names (one a line, or with commas; list numbers are fine) with a side, a group (or a new one) and a plan. Each becomes a person on their own; couples and families are put together on the guest form.
- **Saving a group** (`wedding-save-invite.use-case.ts`): people are matched by their id, so taking one off leaves everyone else's code, phone, seat and answers alone. Only answers changed on the page are sent, so a reply a guest gave on `/rsvp` since the page was opened stays.

## Guest page (`/rsvp`, ADR-0018)

Public and outside the planner: no sign-in and no install icon. A guest types their own code (we type the codes ourselves, like `Tan1234`; capitals and spaces don't matter) and sees a greeting just for them, the countdown, how we know them, our story, an RSVP card for everyone in their group with one block for each event they're invited to (church and dinner answered apart, ADR-0020: yes, no or maybe; a church maybe picks any month to check back, with a warm note if it's after the reply-by date; a dinner maybe only months up to their reply-by date, and is told the seat is held until then), songs for the dance floor (the group sees each other's), and "check back later" for parts not ready yet (dietary needs, getting there). A return visit says when they were last here and what they answered. Each person's reply-by date is their own `guests.reply_by` if set, otherwise `settings.reply_by`; after it the cards only show answers. Someone invited to church only sees nothing about dinner: not their group's dinner invitation or answers, and not songs.

The page reaches the database only through the `wedding_public` functions with the publishable key and no session (`infrastructure/wedding-guest-page.supabase-repository.ts`); in sample mode the same rules run in memory (`application/wedding-guest-page.memory-repository.ts`) on the test groups. Story photos come from the private `wedding-page` bucket as one-hour signed links (`server/wedding-guest-photos.server.ts`, the only secret-key use).

**Test codes:** `TestFamily1` (family: church and dinner, Formal template), `TestClose1` (close friends: church and dinner, Casual), `TestFriend1` (regular friend: church only, Casual); `TestFamily2`, `TestFamily3` and `TestClose2` are the others in their groups. They work in sample mode. On the live site, run `select wedding.seed_test_guests();` in the SQL editor, and `select wedding.turn_off_test_guests();` to soft-delete them all.

**Loading the guest list:** fill `docs/import/wedding-guests-template.csv` (one row per person: group, code, name, phone, side, categories, role, church, dinner, template), then `pnpm import:wedding-guests guests.csv` for a dry run and `--apply` to load. Templates are matched by name.

## Rules and sample data

Rules live in `domain/`, each with tests beside it: dates and the countdown, amounts, invites and their guests, tables and seats, payments and what is due soon (14 days), vendors' paid and to-pay totals, to-dos, and the counts Home shows (people, not invites). Use cases in `application/` add, change and remove each kind of row, seat and unseat guests, and keep seats within each table's limit.

`server/wedding.container.ts` builds the use cases on Supabase repositories (`infrastructure/wedding-*.supabase-repository.ts`, rows mapped in `infrastructure/wedding.mappers.ts`) for the signed-in household, or on memory repositories filled from `infrastructure/wedding.mocks.ts` for sample data (ADR-0007). Every name in the sample data is made up. `e2e/wedding.spec.ts` adds a guest and seats them against the fake Supabase, then reloads to check both were saved.

## Look

Sage green, cream and warm grey from the design, with sand cards in light mode, as `light-dark()` pairs in `wedding.theme.css`, picked with the sun and moon pill or following the phone (ADR-0012); Settings has the "Follow my phone" switch. Headings use Cormorant Garamond (`.wedding-display`), body text DM Sans; both load in the route layout through `next/font`.

## Data model

Schema `wedding` (ADR-0011). Every table is household-owned, with soft delete and `source` / `source_ref` for imports. Amounts are whole cents in SGD.

| Table      | Holds                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| `settings` | one live row per household: wedding date, budget, seats a new table gets (6), dinner pax limit, shared reply-by date |
| `invites`  | a group: a person, couple or family, with its name and notes |
| `guests`   | each person: church and dinner (and `dinner_undecided` for the dinner waitlist, with `waitlist_position`), `church_rsvp` and `dinner_rsvp` (waiting, yes, no, maybe) each with a check-back month, their own `reply_by`, dietary needs, side, code, phone, template, and their dinner table. The old `rsvp` and `check_back_on` are no longer read; a cleanup migration drops them after the deploy |
| `categories`, `guest_categories` | circles (SAICO, uni) and roles (best man); each guest in any number |
| `templates`, `guest_placeholders` | invite message bodies with `{{placeholders}}`, and each guest's own words for them (also the page's greeting and "how we know you") |
| `rsvp_answers` | every answer given, with who gave it and which event (null before 22 Dec) (append-only) |
| `guest_sessions`, `code_attempts`, `visits` | the guest page's code sessions, the wrong-code limit and return visits |
| `songs`, `page_sections`, `story_moments` | song requests; each part of the guest page (live, coming soon, hidden); our story |
| `tables`   | a dinner table's name, its seats and its order                                                        |
| `vendors`  | name, category, contact, phone, notes                                                                 |
| `expenses` | a payment: category, amount, due date, paid date, its vendor, and whether it shows under "due soon"   |
| `todos`    | a to-do, done or not, in order                                                                        |

Categories for vendors and payments: venue, attire, flowers, photo, church, food, rings, other.

The database checks names, amounts, RSVP, dietary values and categories, and that a guest's invite and table are in the same household. Seat limits are kept by the app (ADR-0011).

## Our Hub Ask

Ask on Our Hub reads Wedding Planner through `server/wedding.assistant.ts` (ADR-0013: everything, all shared by both of you), read with the asker's session so RLS decides what it sees. Days are the asker's, in their time zone.

| Read | Holds |
| --- | --- |
| `wedding.plan` | date and days to go, budget (paid, still to pay, left), church and dinner answers counted apart, dinner headcount against the venue limit and the waitlist, seating, open to-dos (up to 25, with counts), payments still to make (up to 15) and each vendor's money |
| `wedding.guests` | one line per person: group, church and dinner answers (or not invited), dinner plan (in, waitlist, out), table, dietary needs, side, circles |

Phone numbers, guest-page codes, contact names, notes and ids are never sent, and asking writes nothing.

## Decisions

- Guests are invites: one invite can hold several people, and seats and counts are people (plan approved by Deon, 2026-12-14).
- Answers, church and dinner are per person; the guest page opens with each person's own code (ADR-0011 amendment, ADR-0018, plan of 20 Dec).
- Invite messages are drafted from templates and opened in WhatsApp for a person to send; sending automatically is in the Parking lot.
- Reminders for payments due are shown in the app only, no push.
- The dinner plan is in, maybe or church only per person, with the venue's limit in settings (ADR-0019).
- Church and dinner are answered apart; the dinner maybe is an ordered, held Waitlist; people invited later have their own reply-by date (ADR-0020, proposed).
- Real guest lists are loaded into production with a script kept outside this repository (it is public), never in a migration or a fixture.
- Desktop layouts in the same app, beside a shared sidebar, with no features the phone lacks (ADR-0021).
- No AI. Money and Calendar stay separate apps; nothing is shared with them.
