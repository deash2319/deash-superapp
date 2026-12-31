-- What a person says about a day of food (Deon, 31 Dec): a main meal they skipped, or, about the
-- whole day, "that was everything" or "leave it out". It is never a food, so it has no calories.
-- Health reads these too, so a day looks the same on the phone and the laptop. Additive.
-- DECISION: kept in Macros, so Health still has no tables — ADR-0028 amendment.
create table macros.day_marks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  -- The day on the person's own clock, as food_entries.eaten_on.
  marked_on date not null,
  said text not null check (said in ('skipped', 'all', 'out')),
  -- The meal that was skipped; null for a mark about the whole day.
  meal text check (meal in ('breakfast', 'lunch', 'dinner')),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint day_marks_meal_only_when_skipped check ((said = 'skipped') = (meal is not null))
);
-- One mark for each meal, and one about the whole day.
create unique index day_marks_live_key
  on macros.day_marks (household_id, person_id, marked_on, coalesce(meal, 'day'))
  where not is_deleted;

create trigger touch_updated_at before update on macros.day_marks
  for each row execute function core.touch_updated_at();

alter table macros.day_marks enable row level security;
-- The household can see each other's days, as it sees their food; only the person marks their own.
create policy members_select on macros.day_marks for select to authenticated
  using (core.is_household_member(household_id));
create policy own_insert on macros.day_marks for insert to authenticated
  with check (person_id = (select auth.uid()) and created_by = (select auth.uid())
    and core.is_household_member(household_id));
create policy own_update on macros.day_marks for update to authenticated
  using (person_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (person_id = (select auth.uid()) and core.is_household_member(household_id));

-- No DELETE grant: a mark taken back is soft deleted (ADR-0003).
grant select, insert, update on macros.day_marks to authenticated;
grant all on macros.day_marks to service_role;
