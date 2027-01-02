# ADR-0024: Money to collect from friends is its own list, for both of us
Date: 2026-12-27 · Status: proposed · Superseded in part by ADR-0031

Context: when one of us pays for friends, Deon wants to log the amount, type in each friend's name, and mark who has paid and how much, where both of us can see who owes whom (27 Dec). Friends do not use the app.

Options:
- A) Friends as extra people on shared bills. Every rule in Us (balance, shares, Settle up) assumes the two of us, so all of it would change.
- B) A separate list in Us: a bill owed to one of us, with typed names, what each owes and what each has paid.
- C) Private to whoever paid, like Mine. Deon asked for both of us to see it.

Decision: B.
- `money.friend_bills` (what, when, `owed_to`) and `money.friend_shares` (name, `owes_cents`, `paid_cents`), household rows like the rest of Us.
- `paid_cents` is everything a friend has paid so far, not a list of payments. Recording it twice changes nothing, and undoing it is typing the old number. A payment also says what the screen showed before, so one of us never writes over what the other just recorded.
- Someone who pays too much shows as such; it never lowers what another friend owes.
- It never counts in the balance between the two of us or in anyone's spending. The part friends owe back is not our spending; our own share is logged as usual.
- Friends' names are other people's details, so Our Hub Ask does not read this list and nothing in it goes to Gemini.

Consequences: no history of when each payment came in; a payments table can be added later without changing these two. The same friend on two bills is two names, not one total. Ask cannot answer "who still owes me" until we decide otherwise.
