# Money (`money`)

Purpose: see where your own money goes, keep track of what the two of you share, and split bills fairly.
Status: building

Money is a new app, not a port: it is built from Deon's design (Mine, Us and Split screens). Split lives inside Money rather than as its own app.

## Top tasks

1. Add a charge, or upload a statement, and see this month's spending by category (Mine).
2. Add a shared expense and see who owes whom (Us).
3. Split a restaurant bill item by item, with service charge and GST shared in proportion (Split).

## What it does beyond the design

- Monthly budgets per category, with a bar that turns warm when you go over.
- Merchant rules: pick a category once and tick "always", and later charges from that merchant sort themselves. The rule leaves out booking codes, which change every time (`GRAB* A-6XYZ` is remembered as `grab`); a rule saved before that still works.
- Statement import from CSV in the browser. Rows are matched on date, amount and description, so importing the same statement twice adds nothing. Card bill payments are left out, both on the card's statement and on the bank account that paid them. Other bills paid from the bank (GIRO, Singtel) count as spending.
- "Worth a look": up to three tips, such as over budget, the biggest rise on last month, charges with no category, and charges that repeat every month.
- Splitting by percentage (ADR-0022): each Us category has a usual split (Settings, tap the category), such as you 65%, Ash 35%. It belongs to the person, whoever pays. A new bill starts from it and can be changed; logged bills never follow a later change. The form says in dollars who will owe whom before you save.
- Paid for you: pick who paid, then "All for you", and you owe all of it.
- Friends (inside Us): money to collect from friends. Log what it was, the amount and which of you gets it, then type each friend's name. The amount is shared evenly until you change what someone owes. Tap a name to record what they have paid so far, in part or in full. It is kept apart from who owes whom between the two of you, and from both of your spending (ADR-0024).
- Pots: shared savings goals (the wedding) with progress and how much a month gets you there on time.
- Mistakes can be taken back: a recorded payment (Paid back, on Us), money put into or taken out of a pot, and a pot (Edit on the pot). All are soft deletes.
- Editing an itemised bill keeps its items, service and GST. If the other person turns out to have paid, each of you still had what you had. Changing the amount or split asks first, because it replaces the items.
- Settle up records that money was paid back. The app never moves money; you pay in your bank app (PayNow) and tap Settle up.

## Privacy

Mine is private to one person even inside the household (ADR-0008). `transactions` and `merchant_rules` carry `owner_id`, and RLS lets only the owner read or write them. Categories can be private (owner set) or shared (no owner). Us, pots and settlements are household-owned like every other app.

Any server code that reads Mine (the Hub assistant, an export) uses the signed-in person's session, never the service role, so it only ever sees that person's Mine.

## Our Hub Ask

Ask on Our Hub reads Money through `server/money.assistant.ts` (ADR-0013): the asker's own Mine and the shared side, never the other person's Mine. Both reads run as the person asking, in their month and time zone, and never add starter categories.

| Read | Holds |
| --- | --- |
| `money.mine` | the asker's Mine this month (total, income, spending by category against budgets, tips, the newest 20 charges) and last month's totals by category |
| `money.us` | this month's shared bills (who paid, the asker's share, by category, the newest 20), who owes whom overall, the last 5 settle-ups, and the pots with who saved what |

`summariseMine` lists only rows the asker owns even if a repository returned more, and the tests feed it the other person's charges and private categories on purpose to prove they never appear. Notes and ids are not sent, and neither is anything from Friends: those are other people's names (ADR-0024, with a test).

## Domain and data

Rules live in `domain/`, all with tests next to them:

| File                             | Holds                                                              |
| -------------------------------- | ------------------------------------------------------------------ |
| `money-amount.entity.ts`         | reading typed amounts into cents, formatting `$2,318` and `$14.20` |
| `money-month.entity.ts`          | `YYYY-MM` and `YYYY-MM-DD` keys, month labels                      |
| `money-transaction.entity.ts`    | a Mine charge, refund or income; what it adds to spending          |
| `money-category.entity.ts`       | Mine and Us categories, name clashes                               |
| `money-merchant-rule.entity.ts`  | merchant keys from statement text, rule matching                   |
| `money-split.entity.ts`          | who covers what percent of a bill, and the rounding                |
| `money-shared-expense.entity.ts` | Us expenses, split modes, each person's share, the running balance |
| `money-receipt.entity.ts`        | item-by-item bill split with service and GST                       |
| `money-friend.entity.ts`         | what friends still owe, part payments, sharing an amount evenly    |
| `money-friend-draft.entity.ts`   | checking the friends form: names, amounts, adding up to the total  |
| `money-pot.entity.ts`            | pot progress and what is needed each month                         |
| `money-statement.entity.ts`      | reading bank and card CSV statements                               |
| `money-summary.entity.ts`        | a month in Mine and in Us                                          |
| `money-insight.entity.ts`        | the "Worth a look" tips                                            |

Amounts are whole cents in SGD. Tables in schema `money` (all with soft delete, `source` and `source_ref` for imports):

| Table               | Holds                                                                                  | Who sees it                                       |
| ------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `categories`        | name, monthly budget, order, an Us category's usual split                                                            | owner only when `owner_id` is set, both when null |
| `transactions`      | your charges, refunds and income; `source = 'statement'` rows carry the statement line | owner only                                        |
| `merchant_rules`    | lower-case words → category                                                            | owner only                                        |
| `shared_expenses`   | an Us bill: who paid, what the other owes (and by what percentage), service and GST when itemised               | both                                              |
| `split_items`       | a bill's items and who each is for                                                     | both                                              |
| `settlements`       | money paid back from one of you to the other                                           | both                                              |
| `pots`              | a savings goal and its date                                                            | both                                              |
| `pot_contributions` | money put in or taken out of a pot                                                     | both                                              |
| `friend_bills`      | something friends are paying back: what, when, which of you gets the money | both |
| `friend_shares`     | a friend on a bill: typed name, what they owe, all they have paid so far | both |

The database also stops a shared row pointing at a private category and the other way round, a private category turning shared, and payers or settlements naming someone outside the household.

The app assumes two people in the household: "the other person" on a bill is the member who did not pay.

## Screens

A bottom tab bar like Aligner's: Mine, Us, Split, Settings. Screens read and write the `money` tables in Supabase; without Supabase settings (local work, tests) they run on sample data held in the browser (ADR-0007).

| Route             | Screen   | Holds                                                                                                                                                                                        |
| ----------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/money`          | Mine     | the month's total with your share of Us, spending by category against budgets, "Worth a look" tips, your charges (tap one with no category to sort it), add a charge, upload a CSV statement |
| `/money/us`       | Us       | who owes whom across all months, who paid what this month, shared spending by category, pots, shared bills, settle up, what was paid back                                                    |
| `/money/us/friends` | Us: Friends | what friends owe each of you, open bills with who has paid, add or edit one, record a payment, and the bills that are all paid |
| `/money/split`    | Split    | who paid, scan a receipt (read by Gemini), items tagged Both or for one of you, service and GST, what the other person owes, add to Us                                                       |
| `/money/settings` | Settings | categories and budgets for Mine and Us, merchants you sorted, feedback notes for Our Hub, and on sample data only, reload or clear it                                                                             |

Light and dark: each view keeps its colours (teal Mine, plum Us, blue Split) in both, as `light-dark()` pairs in `money.theme.css`, picked with the sun and moon pill or following the phone (ADR-0012). Settings has the "Follow my phone" switch.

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
- Deleting a category clears it from transactions and bills that used it and stops its merchant rules, because the access rules only accept rows that point at a live category.
- A new household gets starter categories once, on first open; deleted ones count, so they don't come back.
- `today` is sent as the phone's wall-clock time, because the server runs in UTC. It comes from `useToday`, so an app left open moves on after midnight, and to the new month unless you were looking at a past one.
- Friends: the form makes the ids, so a save sent again after a dropped connection adds nothing twice. A payment is stored as everything paid so far, with what the screen showed before; if the other of you changed it meanwhile, nothing is written over and the newest shows.
- If a change cannot reach the server, the screen says it did not save; if loading fails, Money offers to try again.
- Tests use `infrastructure/money-supabase.fake.ts`, an in-memory stand-in for the client with no `delete`.

## AI

Receipt photos on Split are read by Gemini through the shared helper in `src/integrations/ai` (ADR-0002):

- The phone shrinks the photo to a JPEG (`ui/hooks/use-money-receipt-photo.hook.ts`), since server actions take about 1 MB.
- `server/money.actions.ts` checks the person is signed in, asks Gemini for the items, service and GST, and turns prices into cents. The key never reaches the browser.
- Everything it fills in stays editable before the bill is added. If Gemini is busy, not set up or cannot read the photo, Split says so and the items can be typed.
- Tests and the sample data use `mockReceiptReader`, which always reads the design's receipt.

PDF statements are still planned; statements are CSV for now.

## Decisions

- ADR-0008 (accepted): private rows with `owner_id`, for Mine.
- Service charge is added before GST, and both are shared in proportion to what each person had. Rounding happens once, at the end.
- ADR-0024 (proposed): friends' debts are their own thing, seen by both of you and never sent to the assistant.
- ADR-0022 (proposed): a percentage belongs to a person, not to whoever paid.
- A half split gives the odd cent to the payer, and a percentage split any part of a cent.
- Split (item by item) still shares "Both" items half and half; percentages are for bills logged in one go.
