# Progress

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
