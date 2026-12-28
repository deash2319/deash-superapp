-- Money: split a shared bill by percentage, with a default for each shared category.
-- DECISION: a category's percentage names the person it belongs to, not who paid — ADR-0022
-- Additive: the app that is live now reads and writes neither column, so it keeps working.

-- "Deon covers 65% of Home": `split_person_id` covers `split_percent`, the other person the rest.
-- Both null: split evenly.
alter table money.categories
  add column split_person_id uuid references auth.users (id),
  add column split_percent numeric(5, 2) check (split_percent between 0 and 100),
  add constraint categories_split_complete
    check ((split_person_id is null) = (split_percent is null)),
  -- A private category is one person's own spending, so there is nobody to split it with.
  add constraint categories_split_shared_only
    check (split_person_id is null or owner_id is null);

-- The percentage a bill was split by, as what the person who didn't pay owes. Null when it was
-- split another way. The cents stay what counts; the check stops the two from disagreeing.
alter table money.shared_expenses
  add column other_owes_percent numeric(5, 2) check (other_owes_percent between 0 and 100),
  add constraint shared_expenses_percent_matches_owed
    check (
      other_owes_percent is null
      or other_owes_cents = floor(amount_cents * other_owes_percent / 100)
    );

alter policy visible_insert on money.categories
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (owner_id is null or owner_id = (select auth.uid()))
    and (split_person_id is null or money.in_household(household_id, split_person_id))
  );
alter policy visible_update on money.categories
  with check (
    core.is_household_member(household_id)
    and (owner_id is null or owner_id = (select auth.uid()))
    and (split_person_id is null or money.in_household(household_id, split_person_id))
  );

-- Food and Transport join the shared categories of a household that already has some; a new
-- household gets them from the app's starter list. They take Dining's place in the order, so
-- they list right after it. A household that ever had one, deleted included, is left alone.
insert into money.categories (household_id, owner_id, name, position)
select h.id, null, starter.name,
  coalesce(
    (select min(c.position) from money.categories c
      where c.household_id = h.id and c.owner_id is null and not c.is_deleted
        and lower(c.name) = 'dining'),
    (select max(c.position) + 1 from money.categories c
      where c.household_id = h.id and c.owner_id is null)
  )
from core.households h
cross join (values ('Food'), ('Transport')) as starter (name)
where exists (
    select 1 from money.categories c where c.household_id = h.id and c.owner_id is null)
  and not exists (
    select 1 from money.categories c
    where c.household_id = h.id and c.owner_id is null and lower(c.name) = lower(starter.name));
