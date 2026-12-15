# Wedding Planner (`wedding`)

Purpose: plan our wedding in one place: who is invited, where they sit at dinner, what it costs, who the vendors are and what is left to do.
Status: building (on Supabase, not yet deployed)

Wedding Planner is a new app, not a port: it is built from Deon's design (`Wedding planner - screens.html`, eight screens).

## Top tasks

1. Add a guest and say whether they come to the church, the dinner, both or neither, with RSVP and dietary needs.
2. Seat dinner guests at tables and see who is not seated yet.
3. See what has been paid against the budget and what falls due soon.
4. Tick off the to-do list.

## Screens

A bottom tab bar like Aligner's: Home, Guests, Seating, Expenses, Vendors, To-do. Settings (with the Feedback note for Our Hub) opens from the gear on Home.

| Route                | Screen   | Holds                                                                       |
| -------------------- | -------- | --------------------------------------------------------------------------- |
| `/wedding`           | Home     | the countdown, and a card for each part of the planner                      |
| `/wedding/guests`    | Guests   | invites with Church and Dinner, RSVP and dietary needs; add and edit        |
| `/wedding/guests/new`, `/wedding/guests/[inviteId]` | Add guest | name, each person on the invite, Coming to, RSVP, dietary needs, notes |
| `/wedding/seating`   | Seating  | dinner tables with their guests, "Not seated yet", add and edit a table     |
| `/wedding/seating/new`, `/wedding/seating/[tableId]` | Edit table | name, seats, who sits there, default seats for new tables |
| `/wedding/expenses`  | Expenses | the budget bar, payments due soon, payments by category                     |
| `/wedding/expenses/new`, `/wedding/expenses/[expenseId]` | Add expense | what it is for, amount, category, vendor, paid or due date, "due soon" on or off |
| `/wedding/vendors`   | Vendors  | each vendor's contact, deposit and balance, reminders                       |
| `/wedding/vendors/new`, `/wedding/vendors/[vendorId]` | Edit vendor | name, category, contact, phone, notes, and their payments |
| `/wedding/todo`      | To-do    | things to do and things done                                                |
| `/wedding/settings`  | Settings | wedding date, budget, seats per table, and Feedback                         |

When Supabase is set up, every screen saves the household's planner through server actions (`server/wedding.actions.ts`), like Macros. Without Supabase (local work), the same screens run on sample data kept in the browser, and Settings can reset the sample or start empty.

## Opening Wedding Planner

The layout (`src/app/(apps)/wedding/layout.tsx`) reads the whole household planner on the server with `loadWeddingStart` (`server/wedding.queries.ts`) inside `AppFrame`, in the same request as the hub context (ADR-0015). The store opens on it with no call from the browser. Everything in the planner is shared by both of you and none of it depends on the phone's day, so it needs no time zone. With nobody signed in, no household, or a failed read, it is null and the store loads from the browser as before, with its own error state. Actions take who is signed in and their household from the shared viewer (`getViewer`, via `openWedding`) with no read of their own. After a change the store still reads the planner again, because totals and seat counts are worked out by the use cases.

On Seating, tapping a name under "Not seated yet" picks a table for them; full tables can't be picked. Removing a vendor keeps their payments in Expenses, no longer tied to a vendor.

On Guests, tapping an invite opens Coming to and RSVP right in the list; "Edit" opens the full form. An invite can hold several people (a couple, a family), and each gets their own seat; with no one listed, the invite is one person under its own name.

## Rules and sample data

Rules live in `domain/`, each with tests beside it: dates and the countdown, amounts, invites and their guests, tables and seats, payments and what is due soon (14 days), vendors' paid and to-pay totals, to-dos, and the counts Home shows (people, not invites). Use cases in `application/` add, change and remove each kind of row, seat and unseat guests, and keep seats within each table's limit.

`server/wedding.container.ts` builds the use cases on Supabase repositories (`infrastructure/wedding-*.supabase-repository.ts`, rows mapped in `infrastructure/wedding.mappers.ts`) for the signed-in household, or on memory repositories filled from `infrastructure/wedding.mocks.ts` for sample data (ADR-0007). Every name in the sample data is made up. `e2e/wedding.spec.ts` adds a guest and seats them against the fake Supabase, then reloads to check both were saved.

## Look

Sage green, cream and warm grey from the design, with sand cards in light mode, as `light-dark()` pairs in `wedding.theme.css`, picked with the sun and moon pill or following the phone (ADR-0012); Settings has the "Follow my phone" switch. Headings use Cormorant Garamond (`.wedding-display`), body text DM Sans; both load in the route layout through `next/font`.

## Data model

Schema `wedding` (ADR-0011). Every table is household-owned, with soft delete and `source` / `source_ref` for imports. Amounts are whole cents in SGD.

| Table      | Holds                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| `settings` | one live row per household: wedding date, budget, seats a new table gets (6)                          |
| `invites`  | a person, couple or family: church and dinner on or off, RSVP (waiting, yes, no), dietary needs, notes |
| `guests`   | each person on an invite, and the dinner table they sit at                                            |
| `tables`   | a dinner table's name, its seats and its order                                                        |
| `vendors`  | name, category, contact, phone, notes                                                                 |
| `expenses` | a payment: category, amount, due date, paid date, its vendor, and whether it shows under "due soon"   |
| `todos`    | a to-do, done or not, in order                                                                        |

Categories for vendors and payments: venue, attire, flowers, photo, church, food, rings, other.

The database checks names, amounts, RSVP, dietary values and categories, and that a guest's invite and table are in the same household. Seat limits are kept by the app (ADR-0011).

## Decisions

- Guests are invites: one invite can hold several people, and seats and counts are people (plan approved by Deon, 2026-12-14).
- Reminders for payments due are shown in the app only, no push.
- No AI. Money and Calendar stay separate apps; nothing is shared with them.
