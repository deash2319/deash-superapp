# ADR-0008: Private rows inside the household
Date: 2026-12-12 · Status: accepted (Deon, 2026-12-13)

Context: Every table so far is household-owned: both members see every row (architecture "Per-app schemas"). Money has a Mine view that must stay private to one person even though the two of you share a household, and an Us view you both see. Hiding Mine only in the screens is not enough, because anything with the user's session (the Hub assistant, a later export) could still read it.

Options:
- A) One schema per person. Doubles every table and breaks "schema = slug".
- B) Keep household rows and filter Mine in the app. Leaks through any other reader.
- C) An `owner_id` column on private tables, with RLS that only lets the owner read and write them.

Decision: C.
- A private table has `owner_id uuid not null default auth.uid()` next to `household_id`. Its policies are `owner_id = auth.uid() and core.is_household_member(household_id)` for select, insert and update; there is still no DELETE grant (ADR-0003).
- A table that holds both kinds (Money's categories) makes `owner_id` nullable: null is shared, set is private. Policies allow `owner_id is null or owner_id = auth.uid()`, and a trigger stops a row moving between the two.
- A shared row may not point at a private one (an Us expense in a Mine category) and the reverse; `security invoker` helper functions check it inside the policies.
- Server code that reads private tables uses the signed-in user's session, never the service role, which skips RLS. The Hub assistant reads them as the person asking.
- pgTAP tests for an app with private tables prove the partner cannot read, add, change or take over the other's private rows.

Consequences: Private rows are the exception: only tables that need it get `owner_id`, and the app's README says which. Imports into a private table set `owner_id` to the person importing. Backups taken with the service role still contain private rows, as they contain everything else.
