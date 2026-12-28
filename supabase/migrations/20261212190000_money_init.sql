-- Money: each person's own spending (Mine), the couple's shared spending (Us), receipt splits,
-- settling up and savings pots. Amounts are whole cents in Singapore dollars.
-- DECISION: Mine rows carry owner_id and only their owner can see them — ADR-0008
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create schema money;
grant usage on schema money to authenticated, service_role;

-- Whether a person (the payer, the one paid back, the one adding to a pot) is in the household.
-- security definer, like core.is_household_member, so it does not depend on what the caller can read.
create function money.in_household(target_household uuid, member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from core.household_members
    where household_id = target_household and user_id = member and not is_deleted
  );
$$;

-- A category's owner never changes: a private one cannot be shared, nor a shared one taken private.
create function money.keep_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'the owner of a money category cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- owner_id null: a shared category for Us. Set: a private category for that person's Mine.
create table money.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid references auth.users (id),
  name text not null check (char_length(name) between 1 and 40),
  monthly_budget_cents bigint check (monthly_budget_cents > 0),
  position integer not null default 0,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint categories_household_key unique (id, household_id)
);
create unique index categories_live_name_key
  on money.categories (household_id, owner_id, lower(name)) nulls not distinct
  where not is_deleted;
create unique index categories_source_key
  on money.categories (household_id, owner_id, source, source_ref) nulls not distinct
  where not is_deleted and source_ref is not null;

-- Mine: one person's own spending, refunds and income. Only the owner can see these rows.
create table money.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  spent_on date not null,
  description text not null check (char_length(description) between 1 and 200),
  amount_cents bigint not null check (amount_cents > 0),
  kind text not null default 'spend' check (kind in ('spend', 'refund', 'income')),
  category_id uuid,
  note text check (char_length(note) <= 200),
  -- 'statement' rows keep a reference built from the statement line, so a re-upload adds nothing.
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (category_id, household_id) references money.categories (id, household_id)
);
create index transactions_owner_month_idx
  on money.transactions (owner_id, spent_on) where not is_deleted;
create unique index transactions_source_key
  on money.transactions (household_id, owner_id, source, source_ref) where not is_deleted;

-- "FairPrice is always Food": private to the person who made the rule.
create table money.merchant_rules (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  match text not null check (char_length(match) between 1 and 60 and match = lower(match)),
  category_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (category_id, household_id) references money.categories (id, household_id)
);
create unique index merchant_rules_live_key
  on money.merchant_rules (owner_id, match) where not is_deleted;

-- Us: spending for both. The payer is owed `other_owes_cents` by the other person.
create table money.shared_expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  spent_on date not null,
  description text not null check (char_length(description) between 1 and 200),
  amount_cents bigint not null check (amount_cents > 0),
  category_id uuid,
  paid_by uuid not null default auth.uid() references auth.users (id),
  other_owes_cents bigint not null default 0,
  -- Only for a split receipt: the service charge and GST that were shared in proportion.
  service_percent numeric(4, 2) check (service_percent between 0 and 30),
  gst_percent numeric(4, 2) check (gst_percent between 0 and 30),
  note text check (char_length(note) <= 200),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (category_id, household_id) references money.categories (id, household_id),
  constraint shared_expenses_household_key unique (id, household_id),
  constraint shared_expenses_owed_within_amount
    check (other_owes_cents >= 0 and other_owes_cents <= amount_cents)
);
create index shared_expenses_month_idx
  on money.shared_expenses (household_id, spent_on) where not is_deleted;
create unique index shared_expenses_source_key
  on money.shared_expenses (household_id, source, source_ref) where not is_deleted;

-- The lines of a split receipt. Who a line was for is stored relative to the payer.
create table money.split_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  expense_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  -- Negative for a discount line.
  amount_cents bigint not null check (amount_cents <> 0),
  for_whom text not null default 'both' check (for_whom in ('both', 'payer', 'other')),
  position integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (expense_id, household_id) references money.shared_expenses (id, household_id)
);
create index split_items_expense_idx on money.split_items (expense_id) where not is_deleted;

-- Money that moved between the two of us to clear what was owed. It is paid outside the app.
create table money.settlements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  from_id uuid not null references auth.users (id),
  to_id uuid not null references auth.users (id),
  amount_cents bigint not null check (amount_cents > 0),
  settled_on date not null,
  note text check (char_length(note) <= 200),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint settlements_two_people check (from_id <> to_id)
);
create index settlements_household_idx
  on money.settlements (household_id, settled_on) where not is_deleted;
create unique index settlements_source_key
  on money.settlements (household_id, source, source_ref) where not is_deleted;

-- Shared savings goals, like the wedding.
create table money.pots (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 40),
  target_cents bigint not null check (target_cents > 0),
  target_on date,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint pots_household_key unique (id, household_id)
);
create unique index pots_live_name_key
  on money.pots (household_id, lower(name)) where not is_deleted;
create unique index pots_source_key
  on money.pots (household_id, source, source_ref) where not is_deleted;

create table money.pot_contributions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  pot_id uuid not null,
  member_id uuid not null default auth.uid() references auth.users (id),
  -- Negative when money is taken back out of the pot.
  amount_cents bigint not null check (amount_cents <> 0),
  added_on date not null,
  note text check (char_length(note) <= 200),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (pot_id, household_id) references money.pots (id, household_id)
);
create index pot_contributions_pot_idx
  on money.pot_contributions (pot_id, added_on) where not is_deleted;
create unique index pot_contributions_source_key
  on money.pot_contributions (household_id, source, source_ref) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array[
    'categories', 'transactions', 'merchant_rules', 'shared_expenses', 'split_items',
    'settlements', 'pots', 'pot_contributions'
  ] loop
    execute format(
      'create trigger touch_updated_at before update on money.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table money.%I enable row level security', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on money.%I to authenticated', t);
    execute format('grant all on money.%I to service_role', t);
  end loop;

  -- Shared tables with no people in them: any household member may read, add and change rows.
  foreach t in array array['split_items', 'pots'] loop
    execute format(
      'create policy members_select on money.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    execute format(
      'create policy members_insert on money.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on money.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
  end loop;

  -- Private tables: only the owner, and only inside their own household.
  foreach t in array array['transactions', 'merchant_rules'] loop
    execute format(
      'create policy owner_select on money.%I for select to authenticated
         using (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
  end loop;
end;
$$;

create trigger keep_owner before update on money.categories
  for each row execute function money.keep_owner();

-- Categories: shared ones for everyone in the household, private ones for their owner only.
create policy visible_select on money.categories for select to authenticated
  using (
    core.is_household_member(household_id)
    and (owner_id is null or owner_id = (select auth.uid()))
  );
create policy visible_insert on money.categories for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (owner_id is null or owner_id = (select auth.uid()))
  );
create policy visible_update on money.categories for update to authenticated
  using (
    core.is_household_member(household_id)
    and (owner_id is null or owner_id = (select auth.uid()))
  )
  with check (
    core.is_household_member(household_id)
    and (owner_id is null or owner_id = (select auth.uid()))
  );

-- A private row may only point at its owner's own live category. Runs as the caller, so RLS on
-- categories already hides anyone else's.
create function money.is_own_category(category uuid, owner uuid) returns boolean
language sql stable set search_path = '' as $$
  select category is null or exists (
    select 1 from money.categories c
    where c.id = category and c.owner_id = owner and not c.is_deleted
  );
$$;

-- A shared row may only point at a live shared category.
create function money.is_shared_category(category uuid) returns boolean
language sql stable set search_path = '' as $$
  select category is null or exists (
    select 1 from money.categories c
    where c.id = category and c.owner_id is null and not c.is_deleted
  );
$$;

create policy owner_insert on money.transactions for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and created_by = (select auth.uid())
    and core.is_household_member(household_id)
    and money.is_own_category(category_id, owner_id)
  );
create policy owner_update on money.transactions for update to authenticated
  using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (
    owner_id = (select auth.uid())
    and core.is_household_member(household_id)
    and money.is_own_category(category_id, owner_id)
  );

create policy owner_insert on money.merchant_rules for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and created_by = (select auth.uid())
    and core.is_household_member(household_id)
    and money.is_own_category(category_id, owner_id)
  );
create policy owner_update on money.merchant_rules for update to authenticated
  using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (
    owner_id = (select auth.uid())
    and core.is_household_member(household_id)
    and money.is_own_category(category_id, owner_id)
  );

create policy members_select on money.shared_expenses for select to authenticated
  using (core.is_household_member(household_id));
create policy members_insert on money.shared_expenses for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.in_household(household_id, paid_by)
    and money.is_shared_category(category_id)
  );
create policy members_update on money.shared_expenses for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and money.in_household(household_id, paid_by)
    and money.is_shared_category(category_id)
  );

create policy members_select on money.settlements for select to authenticated
  using (core.is_household_member(household_id));
create policy members_insert on money.settlements for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.in_household(household_id, from_id)
    and money.in_household(household_id, to_id)
  );
create policy members_update on money.settlements for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and money.in_household(household_id, from_id)
    and money.in_household(household_id, to_id)
  );

create policy members_select on money.pot_contributions for select to authenticated
  using (core.is_household_member(household_id));
create policy members_insert on money.pot_contributions for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.in_household(household_id, member_id)
  );
create policy members_update on money.pot_contributions for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and money.in_household(household_id, member_id)
  );

revoke execute on all functions in schema money from public;
grant execute on function
  money.in_household(uuid, uuid),
  money.is_own_category(uuid, uuid),
  money.is_shared_category(uuid)
  to authenticated, service_role;
