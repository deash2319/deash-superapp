# Money (`money`)

Purpose: see where your own money goes, keep track of what the two of you share, split bills fairly, and keep track of your cards.
Status: building

Money is a new app, not a port: it is built from Deon's design (Mine, Record and Scan screens).

## Top tasks

1. Add a charge, or upload a statement, and see this month's spending by category (Mine).
2. Add a shared expense and see who owes whom (Us).
3. Scan a receipt and split it item by item, with each other and with friends, service charge and GST shared in proportion (Scan).
4. See which card checks are due (the bill, the annual fee waiver, a card about to expire), tick them off, and check whether a card earns on a shop's MCC (Cards).

## What it does beyond the design

- Monthly budgets per category, with a bar that turns warm when you go over.
- Merchant rules: pick a category once and tick "always", and later charges from that merchant sort themselves. The rule leaves out booking codes, which change every time (`GRAB* A-6XYZ` is remembered as `grab`); a rule saved before that still works.
- Statement import from CSV in the browser. Rows are matched on date, amount and description, so importing the same statement twice adds nothing. Card bill payments are left out, both on the card's statement and on the bank account that paid them. Other bills paid from the bank (GIRO, Singtel) count as spending.
- "Worth a look": up to three tips, such as over budget, the biggest rise on last month, charges with no category, and charges that repeat every month.
- Splitting with a slider (ADR-0022): one bar, your part on the left, with a handle that stops only at the saved splits (0/100, 35/65, 50/50, 65/35 and 100/0 to start with). Each side says in dollars what it comes to and who will owe whom. "Enter exact amounts" takes two amounts that add up to the bill. The stops are shared and changed in Settings → Splits, two to seven of them; changing one never changes a saved bill.
- Us has two levels of categories: big ones, and small ones with an icon in them, such as 🍜 Ramen in Food. A bill can be in either. A small one counts toward its big one's budget and takes its usual split. Mine has one level.
- A bill added to Us without a category is sorted by itself a few seconds later (ADR-0033): first as you taught it, then by Gemini, from your own list only. When unsure it stays under "Needs sorting". Change a category it chose and both of you have it remembered for bills that say the same or start with it. What a person chose or cleared is never touched, and Mine is left out.
- A bill of Us can be paid in one of thirteen other currencies. The form shows about what it is in SGD at the day's rate, and every balance uses that SGD amount. It is marked "estimate" until you tap "Use card amount" and type what the card charged; the split keeps its proportion. Settle counts the estimates that are left. Friends' bills, scans and Mine are in SGD.
- Record shows a month of Us by day, by category (big ones with totals, biggest first, what needs sorting last) or in bubbles, and opens on the view used last on that phone. A bill that is settled says so in place of who owes what.
- Each big Us category has a usual split (Settings, tap the category), such as you 65%, Ash 35%. It belongs to the person, whoever pays. A new bill starts from it and can be changed; logged bills never follow a later change.
- Shared bills save behind the scenes: the form closes at once and the bill shows in the list as "Saving". With no signal it waits on the phone, "Waiting for signal", and goes by itself later, once. After a sign-out or a new version of the app it goes when Money is opened again. One that is refused stays in the list as "Not saved. Try again", with everything typed kept. If you both changed the same thing of a bill, the form shows both and asks which to keep; changes to different things are both kept.
- Friends (inside Us): bills with friends, each its own entry, that net off to one figure per friend: plus comes to you, minus is yours to pay. Add a bill, tap who was in (a group adds everyone), and say who paid, also when it was a friend. A new name is saved for next time. A friend's page lists what is open and what was paid. "Mark as paid" opens with the whole amount, which settles everything; a part comes off what is left and shows as Adjustments. Each payment can be undone. "Reminder" writes what they owe you with dates and a total, to change, copy and send yourself: the app sends nothing. What friends owe your partner is kept apart. None of it counts in who owes whom between the two of you, or in your spending (ADR-0031).
- Pots: shared savings goals (the wedding) with progress and how much a month gets you there on time.
- Mistakes can be taken back: a recorded payment (Paid back, on Us), money put into or taken out of a pot, and a pot (Edit on the pot). All are soft deletes.
- Editing an itemised bill keeps its items, service and GST. If the other person turns out to have paid, each of you still had what you had. Changing the amount or split asks first, because it replaces the items.
- Settle up records that money was paid back. The app never moves money; you pay in your bank app (PayNow) and tap Settle up.

## Privacy

Cards are shared: both of you see every card, its MCC lists and its checks, so you can help each other keep track (Deon, 27 Dec). Only a card's holder adds, changes or removes it and its lists; either of you can tick a check off or undo a tick. RLS enforces both, not just the screens. A card never holds the card number or security code: the database takes four digits at most, and the app refuses text that looks like a whole card number in any field.

Mine is private to one person even inside the household (ADR-0008). `transactions` and `merchant_rules` carry `owner_id`, and RLS lets only the owner read or write them. Categories can be private (owner set) or shared (no owner). Us, pots and settlements are household-owned like every other app.

Any server code that reads Mine (the Hub assistant, an export) uses the signed-in person's session, never the service role, so it only ever sees that person's Mine.

## Our Hub Ask

Ask on Our Hub reads Money through `server/money.assistant.ts` (ADR-0013): the asker's own Mine and the shared side, never the other person's Mine. Both reads run as the person asking, in their month and time zone, and never add starter categories.

| Read | Holds |
| --- | --- |
| `money.mine` | the asker's Mine this month (total, income, spending by category against budgets, tips, the newest 20 charges) and last month's totals by category |
| `money.us` | this month's shared bills (who paid, the asker's share, by category, the newest 20), who owes whom overall, the last 5 settle-ups, and the pots with who saved what |

`summariseMine` lists only rows the asker owns even if a repository returned more, and the tests feed it the other person's charges and private categories on purpose to prove they never appear. Notes and ids are not sent, and neither is anything from Friends: those are other people's names (ADR-0031, with a test).

## Domain and data

Rules live in `domain/`, all with tests next to them:

| File                             | Holds                                                              |
| -------------------------------- | ------------------------------------------------------------------ |
| `money-amount.entity.ts`         | reading typed amounts into cents, formatting `$2,318` and `$14.20` |
| `money-month.entity.ts`          | `YYYY-MM` and `YYYY-MM-DD` keys, month labels                      |
| `money-transaction.entity.ts`    | a Mine charge, refund or income; what it adds to spending          |
| `money-currency.entity.ts` | the currencies, their decimals, the day's rates, amounts at a rate |
| `money-amount-draft.entity.ts` | the amount field as typed: SGD, an estimate, or what the card charged |
| `money-category.entity.ts`       | Mine and Us categories, the two levels of Us, name clashes         |
| `money-month-view.entity.ts`     | a month of shared bills by day, by category, and what each got     |
| `money-bubbles.entity.ts`        | bubbles sized by amount, packed without touching                   |
| `money-merchant-rule.entity.ts`  | merchant keys from statement text, rule matching                   |
| `money-split.entity.ts`          | who covers what percent of a bill, and the rounding                |
| `money-accent.entity.ts`         | the twelve colours, the parts they are for, the ready-made sets    |
| `money-split-preset.entity.ts`   | the stops on the split slider, which one is nearest, their names   |
| `money-split-draft.entity.ts`    | the split while it is typed: slider or exact amounts               |
| `money-bill-version.entity.ts`   | putting a late edit together with what the other person changed    |
| `money-bill-queue.entity.ts`     | bills typed here that are not saved yet                            |
| `money-shared-expense-draft.entity.ts` | checking a shared bill before it is saved                    |
| `money-shared-expense.entity.ts` | Us expenses, split modes, each person's share, the running balance |
| `money-receipt.entity.ts`        | item-by-item bill of the two of you, with service and GST          |
| `money-scan.entity.ts`           | a receipt with friends: what each had, and what goes to Us and to Friends |
| `money-scan-form.entity.ts`      | a receipt while it is checked and tagged                           |
| `money-us-review.entity.ts`      | every open bill by how it was split, adjustments, what was paid back |
| `money-friend.entity.ts`         | friends, groups, bills, payments; what is open and what is left    |
| `money-friend-split.entity.ts`   | who owes whom for a bill with friends, evenly or by exact amounts  |
| `money-friend-form.entity.ts`    | the friends form while it is typed                                 |
| `money-typed-friend.entity.ts`   | a friend typed on a bill, and the colour they get                  |
| `money-friend-reminder.entity.ts`| the reminder's words                                               |
| `money-emoji.entity.ts`          | whether something typed is one emoji                               |
| `money-pot.entity.ts`            | pot progress and what is needed each month                         |
| `money-statement.entity.ts`      | reading bank and card CSV statements                               |
| `money-summary.entity.ts`        | a month in Mine and in Us                                          |
| `money-insight.entity.ts`        | the "Worth a look" tips                                            |

Amounts are whole cents in SGD. An overseas bill of Us also keeps what was paid, its currency, the rate and whether the SGD amount is an estimate (`original_*` and `is_estimate` on `shared_expenses`). Tables in schema `money` (all with soft delete, `source` and `source_ref` for imports):

| Table               | Holds                                                                                  | Who sees it                                       |
| ------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `categories`        | name, order; for a big one its monthly budget and, in Us, its usual split; in Us also an icon and the big one it is in                                                            | owner only when `owner_id` is set, both when null |
| `transactions`      | your charges, refunds and income; `source = 'statement'` rows carry the statement line | owner only                                        |
| `merchant_rules`    | lower-case words → category                                                            | owner only                                        |
| `shared_expenses`   | an Us bill: who paid, what the other owes (and by what percentage), service and GST when itemised               | both                                              |
| `split_presets`     | a stop on the split slider: who covers what percent | both |
| `split_items`       | a bill's items and who each is for                                                     | both                                              |
| `settlements`       | money paid back from one of you to the other; a bill it settled points at it (`settled_by`)                                           | both                                              |
| `scans`, `scan_items` | a receipt with friends on it: who was there, who paid, its items and who had each; its bill in Us and its friends' bill point at it (`scan_id`) | both |
| `pots`              | a savings goal and its date                                                            | both                                              |
| `pot_contributions` | money put in or taken out of a pot                                                     | both                                              |
| `friends`, `friend_groups`, `friend_group_members` | a friend (name, colour, PayNow name), and groups to pick them by | both |
| `friend_bills`      | a bill with friends: what, when, how much, who was in, and who paid (one of you or a friend) | both |
| `shared_category_rules` | words of a shared bill and the category they mean, learnt from your corrections | both |
| `friend_shares`     | what one friend and one of you owe each other for a bill, which way, and the payment that settled it | both |
| `friend_payments`   | money that went between a friend and one of you, either way | both |

The database refuses a third level of categories, a private category with levels, and a budget or split on a small one. The database also stops a shared row pointing at a private category and the other way round, a private category turning shared, and payers or settlements naming someone outside the household.

The app assumes two people in the household: "the other person" on a bill is the member who did not pay.

## Screens

A bottom tab bar like Aligner's: Mine, Record, Scan, Cards, Settings. Screens read and write the `money` tables in Supabase; without Supabase settings (local work, tests) they run on sample data held in the browser (ADR-0007).

| Route             | Screen   | Holds                                                                                                                                                                                        |
| ----------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/money`          | Mine     | the month's total with your share of Us, spending by category against budgets, "Worth a look" tips, your charges (tap one with no category to sort it), add a charge, upload a CSV statement |
| `/money/record`   | Record: Us | who owes whom across all months, the month's shared bills by day, by category against budgets or in bubbles, who paid what, pots, what was paid back with its bills and Undo, add a bill |
| `/money/record/settle` | Settle | every bill that is not settled, whatever its month, grouped by how it was split; tap one to fix it, then settle up in full or in part |
| `/money/record/friends` | Record: Friends | what comes to you and what you owe, one net figure for each friend, what friends owe your partner, add a bill, and bring back a removed friend |
| `/money/record/friends/[friendId]` | a friend | what is open, what was paid, mark as paid, the reminder, rename or remove them; what they and your partner owe each other, apart |
| `/money/record/friends/groups` | Groups | shortcuts for picking friends: an emoji, a name, and who is in it |
| `/money/scan`     | Scan     | the camera (or the phone's own, a photo, or typing), then who was there, who paid and the items, then who had what; read by Gemini, which never sees a friend's name |
| `/money/scan/[scanId]` | a receipt | change or delete a saved receipt with friends; its bill in Us and its friends' bill follow |
| `/money/cards`    | Cards    | what to check now and in the next 30 days on both people's cards (Done and Undo), "Does a card earn here?" for a four-digit MCC, your cards and the other person's; a card's sheet shows its checks, terms and MCC lists, and its holder can edit or remove it |
| `/money/settings` | Settings | categories and budgets for Mine and Us, the small categories in each big one of Us, the stops on the slider, merchants you sorted, feedback notes for Our Hub, and on sample data only, reload or clear it                                                                             |
| `/money/settings/splits` | Splits | the stops on the split slider: add, change or remove one |
| `/money/settings/colours` | Colours | your own colour for each part (Mine with Settings, Record, Scan, Cards), or a ready-made set |

Light and dark: each part keeps its colours (teal Mine, plum Record, blue Scan) in both, as `light-dark()` pairs in `money.theme.css`, picked with the sun and moon pill or following the phone (ADR-0012).

Your own colours: each person can give each part one of twelve colours in Settings → Colours. A colour is only a hue and a chroma (`domain/money-accent.entity.ts`, the same numbers in `money.theme.css`), and every token is worked out from them at a fixed lightness, so light and dark both follow and text stays readable; `money.theme.test.ts` checks a contrast of at least 4.5 to 1 for all of them. A part nobody picked for keeps its drawn colours exactly, and picking a part's own colour goes back to them. Red for over budget never changes, and in Glass only the accent follows. Picks are saved in `accents` on the person's Money row in `core.user_app_prefs`, read on the server with the light or dark choice, and given to the theme by an empty mark in the page (`MoneyColours`), so the old colour never shows first.

`ui/components/money-store.component.tsx` holds the data and runs the use cases through `server/money.container.ts`; screens read it with `useMoneyStore`. Every component, hook and screen has a test beside it.

## Opening Money

The layout (`src/app/(apps)/money/layout.tsx`) reads the month's overview on the server with `loadMoneyStart` (`server/money.queries.ts`) inside `AppFrame`, in the same request as the hub context (ADR-0015). It adds starter categories when needed, takes the month and day from the phone's time zone cookie (`getPhoneTimeZone`), and hands the overview and the phone's wall-clock time to the shell as `initial`. The store opens on it with no call from the browser. With no time zone cookie yet (a first visit), nobody signed in, or a failed read, `initial` is null and the store loads from the browser as before, with its own error state. Changes still save and then read the overview again, because totals, budgets, tips and who owes whom are worked out on the server from every row.

## How data reaches Supabase

1. A screen calls `run` on the store (`ui/components/money-store.component.tsx`).
2. The store calls a server action in `server/money.actions.ts`. The action checks the input's shape with zod, takes who is signed in and their household from the shared viewer (`getViewer`, `src/lib/auth/viewer.ts`) and the two names from the hub context (`getHubContext`; if that read failed, you are "You" and no partner is named), with no reads of its own, and builds the use cases on Supabase repositories for that one request (`createSupabaseMoneyContainer`).
3. The use case checks the rules and saves through a repository (`infrastructure/money-*.supabase-repository.ts`). Mappers (`infrastructure/money.mappers.ts`) turn rows into domain objects and back, checking each row with zod.
4. Postgres applies RLS and grants: you see only your own Mine, and nobody can hard-delete.

Details worth knowing:

- The client always acts as the signed-in person, never the service role, so RLS keeps Mine private (ADR-0008).
- "Save" updates the editable columns first and adds a full row only when none exists, so an edit never rewrites who added a row or its owner.
- Lists are read in pages of 1,000, Supabase's limit per request.
- Deleting a small category moves its bills to its big one. A big one with small ones in it cannot be deleted in the app; if the database is told to anyway, its small ones become big ones.
- Deleting any other category clears it from transactions and bills that used it and stops its merchant rules, because the access rules only accept rows that point at a live category.
- A new household gets starter categories once, on first open; deleted ones count, so they don't come back.
- `today` is sent as the phone's wall-clock time, because the server runs in UTC. It comes from `useToday`, so an app left open moves on after midnight, and to the new month unless you were looking at a past one.
- Friends: the form makes the ids, so a save sent again after a dropped connection adds nothing twice. A bill goes through `money.save_friend_bill`, so it and its shares are never half saved, and an edit is refused when the other of you changed the bill since the form opened; the form then shows both and asks which to keep. A payment goes through `money.record_friend_payment`, with the balance and the open entries the screen showed; if either is not what is there now, nothing is saved and the newest shows.
- `friend_shares.name` and `paid_cents`, and the triggers `adopt_typed_friend`, `adopt_paid_total` and `move_friend_debts`, are only for the app from before ADR-0031. The new app writes the name once, when a share is added, and never `paid_cents`.
- Shared bills are the exception to step 1: `saveBill` puts the bill in a queue in this browser's storage (`ui/hooks/use-money-bill-queue.hook.ts`), draws it from there and sends it to `saveSharedExpenseAction`, so the form never waits. The form makes the id once, so a bill sent again is the same bill. Queued bills carry who typed them: another person who signs in on that phone never sees or sends them, and the server refuses a bill sent in someone else's name. A bill leaves the queue only when the version that was sent is still the newest.
- A queued bill is sent with what the form was opened on and every version sent before, as an answer can get lost. From those the server tells what was changed here and what the other person changed since (`domain/money-bill-version.entity.ts`): sending a bill again never writes over their edit. An unsent bill that is deleted after it was ever sent is deleted in the database too, as it may have arrived.
- Server actions run one at a time in a browser, so while a bill is on a very slow connection other reads and saves in that tab wait behind it.
- Exchange rates: when Money opens, the phone asks `/api/money/rates` once a day and keeps the answer, so a bill never waits for it and the last rates work without a signal; with none, the form asks for the SGD amount. It is a route because server actions run one at a time. The server reads them through `src/integrations/exchange-rates` (Frankfurter). The use case refuses an "estimate" that is not what its rate makes of the amount.
- If any other change cannot reach the server, the screen says it did not save; if loading fails, Money offers to try again.
- Tests use `infrastructure/money-supabase.fake.ts`, an in-memory stand-in for the client with no `delete`.

## AI

Receipt photos on Scan are read by Gemini through the shared helper in `src/integrations/ai` (ADR-0002):

- The phone shrinks the photo to a JPEG (`ui/hooks/use-money-receipt-photo.hook.ts`), since server actions take about 1 MB.
- `server/money.actions.ts` checks the person is signed in, asks Gemini for the items, service and GST, and turns prices into cents. The key never reaches the browser.
- Everything it fills in stays editable before the bill is added. If Gemini is busy, not set up or cannot read the photo, Scan says so and the items can be typed.
- Tests and the sample data use `mockReceiptReader`, which always reads the design's receipt.

Shared bills without a category are sorted in the background (ADR-0033):

- After the save, or when the description of a blank one changes, a trigger has Supabase call `/api/cron/money-sort-bills`; an hourly check calls it again for what failed, three tries in all. With no address and secret in the vault, as on a local database, nothing is called.
- `application/money-sort-bills.use-case.ts` takes the waiting bills, files those you corrected before, and asks Gemini about the others through `server/money-sort-bills.ts`, with the service role behind it.
- Gemini gets numbered descriptions and category names, and answers with numbers. Your names and your friends' are taken out first (`domain/money-private-words.entity.ts`); a nickname cannot be known. No amount, date, note or person goes along, and nothing that a bill says is logged.
- The database keeps who filed a bill (`category_set_by`) and the tries (`sort_tries`), and only fills blanks.
- While a bill waits, `ui/hooks/use-money-sorting-reads.hook.ts` reads the month again after a few seconds, a few times, and whenever you come back to the app.

PDF statements are still planned; statements are CSV for now.

## Cards

Each card holds a name, the bank, the last four digits (optional), what it earns (cashback, miles, points or none), the expiry month and year as printed, the day each month to check the bill was paid, the day each year to ask for the annual fee to be waived, a https link to the terms with notes and the day they were last read, and notes.

| Check | Comes round | Open until | Ticked off for |
| --- | --- | --- | --- |
| Bill | the bill day each month; the 29th to 31st fall on the last day of a shorter month | the day before the next month's | that month (`YYYY-MM`) |
| Annual fee | that day each year; 29 February is the 28th in other years | 60 days, or the next year's, whichever is first | that year (`YYYY`) |
| Expiry | the 1st of the month before the card runs out | the end of the expiry month | the expiry month (`YYYY-MM`) |

"Coming up" lists checks in the next 30 days; ticking one early counts. One live tick per check (a unique index), so two taps or both of you at once tick it once. Undo soft-deletes the tick, and the database lets a tick be undone but never moved to another card, month or person.

MCC lists hold single codes or runs (`5811-5814`), typed the way banks list them (commas, spaces, dashes). A typo saves none of the list. For a code, a blacklist entry wins over a whitelist one, and a code on both lists says so. The short list of code names in `domain/money-mcc.entity.ts` is only a label; the bank's own list decides.

Code: `domain/money-card*.entity.ts` and `money-mcc.entity.ts`, use cases `application/money-*-card*.use-case.ts` and `money-*-mcc-rule*.use-case.ts`, `infrastructure/money-card.*`, `server/money-cards.container.ts` and `money-cards.actions.ts`, and the screens' `MoneyCardsStore`, which reads the cards only when the Cards tab first opens. Tables `money.cards`, `money.card_mcc_rules` and `money.card_checks`, migration `20261228100000_money_add_cards`. The sample data has two made-up cards; the repository is public, so real cards never go in it.

### Card reminders

Both of you get a phone reminder for every check due, on your own Money phones (Settings, Reminders, Turn on reminders), at 9 AM where each of you is: on the check's day, and again 3 days later ("still to do") if nobody has ticked it off. A check either of you ticks off is never brought up again. A run that comes late still sends, until 9 PM, and nothing goes out at night. Each reminder names whose card it is ("Ash's Travel Miles: ..."), and the checks due on one day come in one notification.

Supabase's schedule (`money-card-reminders`, every half hour) calls `/api/cron/money-card-reminders` with the cron secret (ADR-0010). The sender reads with the service role, since nobody is signed in, and records each send in `money.card_reminder_sends` before it goes (one live row per person, check and round), so overlapping runs send once; a send that fails is taken back for a later run. Each person's time zone is their Money row in `core.user_app_prefs`, saved when Money opens on a phone in a new zone; until then their Calendar zone, then Singapore. Migration `20261228110000_money_add_card_reminders`.

Not built yet: ranking cards for a payment by caps, minimum spend or mile value (asked for on 14 Dec, not in the 27 Dec list). Hub Ask does not read cards yet.

## Decisions

- ADR-0008 (accepted): private rows with `owner_id`, for Mine.
- ADR-0023 (proposed): cards seen by both, changed only by their holder; either ticks a check.
- Service charge is added before GST, and both are shared in proportion to what each person had. Rounding happens once, at the end.
- ADR-0031 (proposed): friends are saved people, can be the payer, and pay back one payment at a time; friends' debts stay their own thing, seen by both of you and never sent to the assistant (from ADR-0024).
- ADR-0022 (proposed): a percentage belongs to a person, not to whoever paid.
- A half split gives the odd cent to the payer, and a percentage split any part of a cent.
- An item on a receipt is shared evenly by everyone who had it; percentages are for bills logged in one go.

## Hub widgets
What Money offers the hub's home (ADR-0025), in `ui/widgets/`:
- Does a card earn here? (`money.card-check`): the Cards tab's MCC check, for both people's cards (ADR-0023). It reads cards and their lists only, never Mine.
