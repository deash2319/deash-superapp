-- Wedding Planner: who is invited (to the church, the dinner or both), where each guest sits at
-- dinner, what the wedding costs and when each payment is due, the vendors, and the to-do list.
-- Amounts are whole cents in Singapore dollars.
-- DECISION: an invite holds one or more guests; counts and seats are people — ADR-0010
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create schema wedding;
grant usage on schema wedding to authenticated, service_role;

-- One live row per household: the date, the budget and how many seats a new table gets.
create table wedding.settings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  wedding_date date,
  budget_cents bigint check (budget_cents >= 0),
  default_table_seats integer not null default 6 check (default_table_seats between 1 and 30),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index settings_live_household_key
  on wedding.settings (household_id) where not is_deleted;

-- An invite: a person, a couple or a family, invited to the church, the dinner, both or neither
-- (neither = on the list but not inviting them). RSVP and dietary needs are per invite.
create table wedding.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 120),
  attends_church boolean not null default false,
  attends_dinner boolean not null default false,
  rsvp text not null default 'waiting' check (rsvp in ('waiting', 'yes', 'no')),
  dietary text[] not null default '{}'
    check (dietary <@ array['vegetarian', 'vegan', 'halal', 'no_peanuts', 'gluten_free']::text[]),
  dietary_other text check (char_length(dietary_other) between 1 and 120),
  notes text check (char_length(notes) <= 500),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint invites_household_key unique (id, household_id)
);
create unique index invites_source_key
  on wedding.invites (household_id, source, source_ref) where not is_deleted;

-- A dinner table. Seats are a limit the app keeps: lowering it unseats the last guests seated.
create table wedding.tables (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 60),
  seats integer not null check (seats between 1 and 30),
  position integer not null default 0,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint tables_household_key unique (id, household_id)
);
create unique index tables_source_key
  on wedding.tables (household_id, source, source_ref) where not is_deleted;

-- A person on an invite, and the dinner table they sit at (null: not seated yet).
create table wedding.guests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  invite_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  position integer not null default 0,
  table_id uuid,
  seated_at timestamptz,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (invite_id, household_id) references wedding.invites (id, household_id),
  foreign key (table_id, household_id) references wedding.tables (id, household_id),
  constraint guests_seated_has_time check ((table_id is null) = (seated_at is null))
);
create index guests_invite_idx on wedding.guests (invite_id) where not is_deleted;
create index guests_table_idx on wedding.guests (table_id) where not is_deleted;
create unique index guests_source_key
  on wedding.guests (household_id, source, source_ref) where not is_deleted;

create table wedding.vendors (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 120),
  category text not null check (
    category in ('venue', 'attire', 'flowers', 'photo', 'church', 'food', 'rings', 'other')),
  contact_name text check (char_length(contact_name) between 1 and 120),
  phone text check (char_length(phone) between 1 and 40),
  notes text check (char_length(notes) <= 500),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint vendors_household_key unique (id, household_id)
);
create unique index vendors_source_key
  on wedding.vendors (household_id, source, source_ref) where not is_deleted;

-- A payment: paid (paid_on set) or still to pay (due_on, optional). A vendor's deposit and
-- balance are its payments. `remind` shows it under "due soon" in the app; there is no push.
create table wedding.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  description text not null check (char_length(description) between 1 and 120),
  category text not null check (
    category in ('venue', 'attire', 'flowers', 'photo', 'church', 'food', 'rings', 'other')),
  amount_cents bigint not null check (amount_cents > 0),
  due_on date,
  paid_on date,
  vendor_id uuid,
  remind boolean not null default true,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (vendor_id, household_id) references wedding.vendors (id, household_id)
);
create index expenses_vendor_idx on wedding.expenses (vendor_id) where not is_deleted;
create unique index expenses_source_key
  on wedding.expenses (household_id, source, source_ref) where not is_deleted;

create table wedding.todos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  title text not null check (char_length(title) between 1 and 200),
  is_done boolean not null default false,
  done_at timestamptz,
  position integer not null default 0,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint todos_done_has_time check (is_done or done_at is null)
);
create unique index todos_source_key
  on wedding.todos (household_id, source, source_ref) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array['settings', 'invites', 'tables', 'guests', 'vendors', 'expenses', 'todos'] loop
    execute format(
      'create trigger touch_updated_at before update on wedding.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table wedding.%I enable row level security', t);
    execute format(
      'create policy members_select on wedding.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    execute format(
      'create policy members_insert on wedding.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on wedding.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on wedding.%I to authenticated', t);
    execute format('grant all on wedding.%I to service_role', t);
  end loop;
end;
$$;
