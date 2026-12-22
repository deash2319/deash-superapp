# ADR-0019: Wedding dinner plan
Date: 2026-12-20 · Status: accepted (Deon, 2026-12-21)

Context: Everyone on our lists is invited to the church; the dinner venue has a pax limit, so we need to sort people into "in for dinner", "maybe" and "church only" and watch the count against the limit. Guests already have `attends_dinner`, which the guest page, seating and counts read.

Options:
- A) Turn `attends_dinner` into a three-value column. One field, but every reader of it changes, and the guest page would see "maybe" people as invited.
- B) Keep `attends_dinner` as the truth for "invited to dinner" and add `dinner_undecided` for the shortlist, never true together (a check constraint). Readers stay as they are.
- C) A separate shortlist table. More joins for one flag.

Decision: B. A guest's dinner plan is `in` (attends_dinner), `maybe` (dinner_undecided) or `out` (neither). The pax limit is `settings.dinner_pax_limit`; the headcount is everyone in for dinner who hasn't answered No.
- Groups on the lists (Church friends, SAICO, Work (TJC)) are the existing categories (`wedding.categories`, `wedding.guest_categories`); a person can be in more than one.
- Whose list someone came from is their `side` (deon, ash, both). Two people with the same name are flagged as a possible duplicate; "Same person" keeps one, gives it both sides' groups and side `both`, and soft-deletes the other. Different people are told apart by renaming.

Consequences: The planner can move people between in, maybe and out without touching the guest page. Moving someone out or to maybe also frees their dinner seat. Real guest names never go into the repository (it is public); lists are loaded into production with an idempotent script kept outside the repo.

Kinds: a group is a circle unless it describes what someone is to us rather than where we know them from; VIP is a role (Deon: "infer and implement", 2026-12-21). Groups are added, renamed, marked circle or role, and deleted (soft) on Guests → Groups.

Amended 2026-12-22 (ADR-0020): the maybe is the dinner **Waitlist**, with an order (`waitlist_position`). People on it are held until they're invited, made church only, or messaged. The headcount reads the dinner answer only.
