# ADR-0022: A percentage split belongs to a person, not to whoever paid
Date: 2026-12-27 · Status: proposed

Context: Deon wants shared bills split by percentage (65/35, 50/50, 0/100), with a default for each category that can be changed on each bill (27 Dec). `shared_expenses` only kept `other_owes_cents`, what the person who didn't pay owes. A bill can be paid by either of us, so "65/35" needs a fixed meaning.

Options:
- A) The percentage follows the payer: whoever pays covers 65%. Then who covers more of the mortgage would change with whose card was used.
- B) The percentage names a person: Deon covers 65% of Home, Ash the rest, whoever pays. If Deon pays, Ash owes 35%; if Ash pays, Deon owes 65%.
- C) A table with one share per person. Ready for three people, but Money assumes two everywhere.

Decision: B.
- `categories.split_person_id` and `split_percent` (both or neither, Us categories only). Neither set means half each.
- `shared_expenses.other_owes_percent` keeps the percentage a bill was split by, next to `other_owes_cents`, so changing the amount later can work the share out again. The cents are what every balance adds up; a check constraint refuses a row where the two disagree.
- Rounding: whole cents, rounded down, so a part of a cent stays with the payer, as "Split in half" always did.
- The default is copied into a bill when it is logged. Changing it later changes no logged bill.
- "All for you" and "All for Ash" in the form name a person as well, so they keep their meaning when the payer changes.

Consequences: the live app ignores the new columns, so the migration can run before the deploy. If the code were ever rolled back, editing the amount of a bill split by percentage would be refused rather than saved wrong. A third person in the household would need option C.

Amended 2 January 2027: the stops 100/0 and 0/100 replace "All for you" and "All for Ash". The form picks the percentage on a slider that stops at splits saved for the household (`money.split_presets`, each a percentage that belongs to a person, as here). A bill keeps its own percentage, so changing or removing a stop changes no bill.
