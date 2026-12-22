# ADR-0011: Wedding invites and guests
Date: 2026-12-14 · Status: accepted

Context: Deon's Wedding Planner design lists guests as rows like "the Tan family", each invited to the church, the dinner or both, with one RSVP and dietary needs. Seating, though, is per person: a table holds six people, not six families, and a family can sit at two tables. Counts on Home ("85 guests") are people too.

Options:
- A) One row per person, with a free-text "party" name to group them. Simple seating, but RSVP and church/dinner have to be kept the same on every person of a family by hand.
- B) One row per invite, with a head count. Easy guest list, but seating cannot say who sits where.
- C) Invites holding guests: `wedding.invites` carries what is decided once for the group (church, dinner, RSVP, dietary, notes) and `wedding.guests` carries each person, with the table they sit at.

Decision: C (Deon approved the plan with invites that hold several people, 2026-12-14).
- Every count and seat is a guest (a person). An invite with church and dinner both off is on the list but not invited.
- Only guests whose invite is coming to the dinner and has not said No can be seated. A guest is seated when `table_id` is set, with `seated_at` saying when.
- A table's `seats` is a limit the app keeps, not the database: lowering it moves the most recently seated guests back to "Not seated yet". Soft-deleting a table or an invite unseats or removes its guests in the same use case.
- Dietary needs are per invite: a fixed list (`vegetarian`, `vegan`, `halal`, `no_peanuts`, `gluten_free`) plus one free-text `dietary_other`.
- Expenses and vendors share one list of payments: a vendor's deposit and balance are its payments in `wedding.expenses`, paid when `paid_on` is set.

Amended 2026-12-20 (ADR-0018): RSVP (now with `maybe` and a check-back month), dietary needs, church and dinner are per guest; an invite is shown as a group and keeps its name and notes. Guests also have a side (`deon`, `ash`, `both`), their own code, a phone and a template; categories (circles and roles) link to guests through `guest_categories`. The invite's old columns were dropped on 2026-12-21 (`wedding_drop_invite_answers`).

Amended 2026-12-22 (ADR-0020): each guest answers church and dinner apart (`church_rsvp`, `dinner_rsvp`, each with its own check-back month), and can have their own `reply_by`.

Consequences: Seating and counts are exact per person. Adding a family takes one invite and a name per person. A guest's dietary need is the invite's; if one person in a family differs, it goes in `dietary_other` or the notes.
