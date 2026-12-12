-- Macros: what each of us ate, with calories and protein, carbs and fat, and our daily targets.
-- Numbers can come from an AI estimate (ADR-0002), so each entry says where they came from.
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create schema macros;
grant usage on schema macros to authenticated, service_role;

-- One live row per person: the daily goals the Today screen measures against.
create table macros.targets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  calories integer not null check (calories between 800 and 10000),
  protein_g numeric(6, 1) not null check (protein_g between 0 and 1000),
  carbs_g numeric(6, 1) not null check (carbs_g between 0 and 1000),
  fat_g numeric(6, 1) not null check (fat_g between 0 and 1000),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index targets_live_person_key
  on macros.targets (household_id, person_id) where not is_deleted;
create unique index targets_source_key
  on macros.targets (household_id, source, source_ref) where not is_deleted;

create table macros.food_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- Who ate it; the other household member can see it too.
  person_id uuid not null default auth.uid() references auth.users (id),
  -- The local day it counts towards, kept apart from eaten_at so a late snack
  -- stays on the day the phone showed, whatever the server's time zone.
  eaten_on date not null,
  eaten_at timestamptz not null default now(),
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(name) between 1 and 120),
  -- Set when an AI estimate was scaled to a portion; null for entries typed by hand.
  portion text check (portion in ('small', 'regular', 'large')),
  calories integer not null check (calories between 0 and 10000),
  protein_g numeric(6, 1) not null default 0 check (protein_g between 0 and 1000),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g between 0 and 1000),
  fat_g numeric(6, 1) not null default 0 check (fat_g between 0 and 1000),
  -- ADR-0002: AI-filled values are marked, and stay editable.
  estimate_source text not null default 'manual' check (estimate_source in ('manual', 'ai')),
  ai_confidence text check (ai_confidence in ('low', 'medium', 'high')),
  note text check (char_length(note) <= 300),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint food_entries_confidence_only_for_ai
    check (ai_confidence is null or estimate_source = 'ai')
);
create index food_entries_person_day_idx
  on macros.food_entries (person_id, eaten_on) where not is_deleted;
create unique index food_entries_source_key
  on macros.food_entries (household_id, source, source_ref) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array['targets', 'food_entries'] loop
    execute format(
      'create trigger touch_updated_at before update on macros.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table macros.%I enable row level security', t);
    execute format(
      'create policy members_select on macros.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    -- The person a row is about must belong to the same household.
    execute format(
      'create policy members_insert on macros.%I for insert to authenticated
         with check (
           core.is_household_member(household_id)
           and created_by = (select auth.uid())
           and exists (
             select 1 from core.household_members m
             where m.household_id = %I.household_id
               and m.user_id = %I.person_id
               and not m.is_deleted
           )
         )', t, t, t);
    execute format(
      'create policy members_update on macros.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (
           core.is_household_member(household_id)
           and exists (
             select 1 from core.household_members m
             where m.household_id = %I.household_id
               and m.user_id = %I.person_id
               and not m.is_deleted
           )
         )', t, t, t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on macros.%I to authenticated', t);
    execute format('grant all on macros.%I to service_role', t);
  end loop;
end;
$$;
