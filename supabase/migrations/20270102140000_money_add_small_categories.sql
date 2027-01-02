-- Money: a second level of categories for Us, each with an icon.
-- Additive: the app that is live now reads neither column. Until the new app is out it lists the small
-- categories beside the big ones, refuses a budget or a split on one, and leaves the bills of one it
-- deletes to be sorted, as it does for any category.

alter table money.categories
  add column parent_id uuid,
  add column icon text check (char_length(icon) between 1 and 16),
  add foreign key (parent_id, household_id) references money.categories (id, household_id),
  add constraint categories_small_shared_only check (parent_id is null or owner_id is null),
  add constraint categories_not_in_itself check (parent_id <> id),
  -- A small category takes its big one's budget and usual split.
  add constraint categories_small_has_no_budget_or_split
    check (parent_id is null or (monthly_budget_cents is null and split_person_id is null));
create index categories_parent_idx on money.categories (parent_id) where not is_deleted;
comment on column money.categories.parent_id is
  'The big category it is in, for a small one of Us. Null for a big one, and for every one in Mine.';

-- Two levels and no more: a small category is in a live big one, and one that has small ones stays big.
create function money.check_category_level() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  -- Two saves at once see each other, so neither can slip a third level past the other.
  perform pg_advisory_xact_lock(hashtextextended('money.categories ' || new.household_id, 0));
  if not exists (
    select 1 from money.categories
    where id = new.parent_id and owner_id is null and parent_id is null and not is_deleted
  ) then
    raise exception 'money: a small category has to be in a big one of Us' using errcode = '23514';
  end if;
  if exists (select 1 from money.categories where parent_id = new.id and not is_deleted) then
    raise exception 'money: a category with small ones in it cannot be a small one'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger check_level before insert or update of parent_id on money.categories
  for each row when (new.parent_id is not null and not new.is_deleted)
  execute function money.check_category_level();

-- The app refuses to delete a big category with small ones in it. The app from before this, and two
-- phones at once, can still do it: then the small ones stay, as big ones, and no bill is left out.
create function money.keep_small_categories() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  -- One that is being added to it at this moment is waited for.
  perform pg_advisory_xact_lock(hashtextextended('money.categories ' || new.household_id, 0));
  update money.categories set parent_id = null where parent_id = new.id and not is_deleted;
  return null;
end;
$$;
create trigger keep_small_categories after update of is_deleted on money.categories
  for each row when (new.is_deleted and not old.is_deleted)
  execute function money.keep_small_categories();

do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'money.check_category_level()', 'money.keep_small_categories()'
  ]::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;

-- The new starting list, for a household that already has categories in Us. A new household gets it
-- from the app. What either person renamed, used, added or deleted stays as they left it.
create function money.add_starting_categories() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  -- Dining is part of Food now. It goes only when nobody has used or changed it.
  update money.categories c
  set is_deleted = true, deleted_at = now()
  where c.owner_id is null and not c.is_deleted and c.name = 'Dining'
    and c.monthly_budget_cents is null and c.split_person_id is null
    and not exists (select 1 from money.shared_expenses e where e.category_id = c.id)
    and exists (
      select 1 from money.categories food
      where food.household_id = c.household_id and food.owner_id is null
        and not food.is_deleted and lower(food.name) = 'food');

  -- A big one that was ever there by that name, deleted ones included, is not added again.
  insert into money.categories (household_id, owner_id, name, icon, position)
  select h.id, null, big.name, big.icon,
    (select max(c.position) from money.categories c
      where c.household_id = h.id and c.owner_id is null) + big.place
  from core.households h
  cross join (values ('Shopping', '🛍️', 1), ('Entertainment', '🎉', 2)) as big (name, icon, place)
  where exists (
      select 1 from money.categories c where c.household_id = h.id and c.owner_id is null)
    and not exists (
      select 1 from money.categories c
      where c.household_id = h.id and c.owner_id is null and lower(c.name) = lower(big.name));

  update money.categories c
  set icon = big.icon
  from (values
    ('food', '🍴'), ('groceries', '🧺'), ('transport', '🚗'), ('home and mortgage', '🏡'),
    ('shopping', '🛍️'), ('entertainment', '🎉'), ('travel', '🧳'), ('wedding', '💍'),
    ('other', '🗂️')
  ) as big (name, icon)
  where c.owner_id is null and not c.is_deleted and c.icon is null and lower(c.name) = big.name;

  insert into money.categories (household_id, owner_id, parent_id, name, icon, position)
  select parent.household_id, null, parent.id, small.name, small.icon, small.place
  from (values
    ('food', 'Ramen', '🍜', 0),
    ('food', 'Bubble tea', '🧋', 1),
    ('food', 'Cafe', '☕', 2),
    ('food', 'Restaurant', '🍽️', 3),
    ('food', 'Hawker and takeaway', '🍱', 4),
    ('groceries', 'Supermarket', '🛒', 0),
    ('transport', 'Taxi and Grab', '🚕', 0),
    ('transport', 'Train and bus', '🚇', 1),
    ('transport', 'Car and charging', '⚡', 2),
    ('shopping', 'Online', '📦', 0),
    ('shopping', 'Clothes', '👕', 1),
    ('shopping', 'Household', '🏠', 2),
    ('entertainment', 'Movies', '🎬', 0),
    ('entertainment', 'Couple activities', '💑', 1),
    ('entertainment', 'Shows and events', '🎤', 2),
    ('home and mortgage', 'Mortgage', '🏦', 0),
    ('home and mortgage', 'Utilities', '💡', 1),
    ('home and mortgage', 'Repairs', '🔧', 2),
    ('travel', 'Flights', '✈️', 0),
    ('travel', 'Stays', '🏨', 1),
    ('travel', 'Attractions', '🎟️', 2)
  ) as small (big, name, icon, place)
  join money.categories parent
    on parent.owner_id is null and parent.parent_id is null and not parent.is_deleted
      and lower(parent.name) = small.big
  where not exists (
    select 1 from money.categories c
    where c.household_id = parent.household_id and c.owner_id is null
      and lower(c.name) = lower(small.name));
end;
$$;
select money.add_starting_categories();
drop function money.add_starting_categories();
