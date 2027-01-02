# ADR-0033: Shared bills are sorted in the background
Date: 2027-01-02 · Status: proposed

Context: a shared bill should take a few seconds to add, so its category is left out more often than not. Deon wants it filled in by itself, with Gemini, without the save ever waiting for it (design of 2 Jan). Mine is private and stays out of this (ADR-0008).

Options:
- A) Ask while saving. The save then waits for Gemini, and fails or hangs when Gemini does.
- B) Ask from the phone after saving. It stops when the app is closed, and bills that waited for a signal are missed.
- C) Ask from the database once the bill is saved, through the same route and secret as the reminders.

Decision: C.
- A trigger on new rows of `money.shared_expenses` and an hourly `pg_cron` job call `/api/cron/money-sort-bills`. The trigger catches every error, and the call leaves only after the save is done, so nothing there can stop a save.
- Nobody is signed in then, so the route uses the service role behind `CRON_SECRET`, as in ADR-0010. It reads Us only, never Mine or an amount, and writes through two functions that only it may call: `money.take_bills_to_sort` hands out a bill and counts the try, `money.file_bill` fills a category that is still blank, on a bill that still says the same, with a live shared category of that household.
- First what was taught: changing a category that the sorting chose is remembered in `money.shared_category_rules` for both of us, for bills that say the same or start with it. Then Gemini, which answers with numbers from the household's own list and can never add to it.
- Gemini gets descriptions and category names. Our own names and those of saved friends are taken out of a description first.
- Unsure leaves the bill under "Needs sorting" and it is not asked about again. A call that failed is tried again by the hourly check, three tries in all.
- The database notes who filed a bill (`category_set_by`): any change of category is a person's, except through `money.file_bill`. A category that a person chose or cleared is never touched. Bills from before this are left as they are.

Consequences: each new bill without a category costs one call of the free Gemini allowance, or none when it was taught. While a bill waits, Money reads the month again after a few seconds and when you come back to it. A name that is not a saved friend's still goes out with a description that holds it. To undo: drop the trigger `ask_to_sort` and `select cron.unschedule('money-sort-bills')`; bills can still be sorted by hand.
