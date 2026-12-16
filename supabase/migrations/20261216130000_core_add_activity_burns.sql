-- Calories burnt by exercise, shared between apps through core: Gym writes a row when a workout
-- has calories, Macros reads them into the day's calorie bar. Apps never import each other
-- (01-architecture), so this table is the hand-over, keyed by the source app and row.
-- DECISION: an id equal to the source row's id lets the writer upsert it; no foreign key, so
-- either app stays deletable — ADR-0017

create table core.activity_burns (
  -- The source row's id (a Gym workout's), so writing it again replaces it.
  id uuid primary key,
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  app_slug text not null check (app_slug ~ '^[a-z][a-z0-9]*$'),
  -- When the exercise ended; the reader turns it into a local day.
  burned_at timestamptz not null,
  kcal integer not null check (kcal between 0 and 5000),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

create index activity_burns_person_idx
  on core.activity_burns (person_id, burned_at desc) where not is_deleted;

create trigger touch_updated_at before update on core.activity_burns
  for each row execute function core.touch_updated_at();

alter table core.activity_burns enable row level security;

-- Readable by the household, like the apps' own rows; written only for oneself.
create policy members_select on core.activity_burns for select to authenticated
  using (core.is_household_member(household_id));
create policy owner_insert on core.activity_burns for insert to authenticated
  with check (core.is_household_member(household_id)
    and person_id = (select auth.uid()) and created_by = (select auth.uid()));
create policy owner_update on core.activity_burns for update to authenticated
  using (person_id = (select auth.uid()))
  with check (core.is_household_member(household_id) and person_id = (select auth.uid()));

grant select, insert, update on core.activity_burns to authenticated;
grant all on core.activity_burns to service_role;
