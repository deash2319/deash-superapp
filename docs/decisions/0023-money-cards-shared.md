# ADR-0023: Money's cards are shared, and only their holder changes them
Date: 2026-12-27 · Status: proposed

Context: Deon asked for a Cards tab in Money (27 Dec): the cards each of you holds, their expiry, when to ask for the annual fee to be waived, when to check the bill was paid, the bank's terms, and which MCCs earn or do not earn. He wants you both to see each other's cards "so that we will be able to help each other to keep track", and both of you reminded (27 Dec). Mine stays private (ADR-0008), and ADR-0013's table had no row for cards.

Options:
- A) Private cards, like Mine. Nobody can help the other keep track, which is what was asked for.
- B) Household rows that either of you can change. A slip by one person edits or removes the other's card.
- C) Household rows that both read; only the holder (`owner_id`) adds, changes or removes a card and its MCC lists; either of you ticks a check off or undoes a tick.

Decision: C.
- `money.cards` has `owner_id not null default auth.uid()`; select is `core.is_household_member(household_id)`; insert and update need `owner_id = auth.uid()`. `money.card_mcc_rules` checks `money.is_own_card(card_id)` (security invoker) on insert and update.
- `money.card_checks` is written by either member, in their own name (`done_by = auth.uid()`), on a live card; one live tick per check (unique index); a trigger lets a tick be undone but not moved to another card, check or person.
- No card number, expiry day or security code is stored: `last_four` takes four digits at most, and the app refuses text that looks like a whole card number in any field.
- Reminders for the checks go to both of you and name whose card it is; once either of you ticks a check off, no more reminders go out for it (next PR).

Consequences: ADR-0013's table gains a row: Money's Cards are seen by both, changed only by the holder. Hub Ask does not read cards yet; if it does, it reads both people's, labelled. To undo: a migration that narrows the select policies to `owner_id = auth.uid()`.
