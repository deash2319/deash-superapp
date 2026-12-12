-- Gym: lifts and cardio, routines, 3-rep maxes, injuries and body weight (ADR-0005).
-- Training data belongs to one person (`person_id`); the other household member can see it, as
-- with everything in the superapp. Exercises are shared by the household.
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create schema fitness;
grant usage on schema fitness to authenticated, service_role;

-- Lifts only: cardio is logged by activity. `loaded_areas` lets routines avoid injured areas.
create table fitness.exercises (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 60),
  category text not null check (category in ('push', 'pull', 'legs', 'core')),
  loaded_areas text[] not null default '{}' check (
    loaded_areas <@ array['neck', 'shoulder', 'upper_back', 'lower_back', 'elbow', 'wrist',
      'hip', 'knee', 'ankle']
  ),
  step_kg numeric(4, 2) not null default 2.5 check (step_kg > 0),
  -- Set for exercises from the built-in library, which the AI coach may pick from.
  library_key text,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint exercises_household_key unique (id, household_id)
);
create unique index exercises_live_name_key
  on fitness.exercises (household_id, lower(name)) where not is_deleted;
create unique index exercises_library_key
  on fitness.exercises (household_id, library_key) where library_key is not null and not is_deleted;
create unique index exercises_source_key
  on fitness.exercises (household_id, source, source_ref) where not is_deleted;

create table fitness.routines (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  name text not null check (char_length(name) between 1 and 60),
  goal text not null check (goal in ('strength', 'muscle', 'general')),
  days_per_week integer not null check (days_per_week between 1 and 7),
  started_on date not null,
  made_by text not null default 'manual' check (made_by in ('manual', 'ai')),
  summary text not null default '' check (char_length(summary) <= 600),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint routines_household_key unique (id, household_id)
);
-- One routine is followed at a time per person; older ones stay for history.
create unique index routines_one_active_key
  on fitness.routines (household_id, person_id) where is_active and not is_deleted;

create table fitness.routine_days (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  routine_id uuid not null,
  position integer not null check (position >= 0),
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (routine_id, household_id) references fitness.routines (id, household_id),
  constraint routine_days_household_key unique (id, household_id)
);
create index routine_days_routine_idx on fitness.routine_days (routine_id, position) where not is_deleted;

create table fitness.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  routine_day_id uuid not null,
  exercise_id uuid not null,
  position integer not null check (position >= 0),
  sets integer not null check (sets between 1 and 10),
  reps_low integer not null check (reps_low between 1 and 50),
  reps_high integer not null check (reps_high between 1 and 50),
  -- Starting weight worked out from the person's max; null when there is none.
  target_kg numeric(6, 2) check (target_kg >= 0),
  rest_seconds integer not null default 90 check (rest_seconds between 0 and 600),
  note text not null default '' check (char_length(note) <= 200),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (routine_day_id, household_id) references fitness.routine_days (id, household_id),
  foreign key (exercise_id, household_id) references fitness.exercises (id, household_id),
  constraint routine_exercises_reps_range check (reps_high >= reps_low)
);
create index routine_exercises_day_idx
  on fitness.routine_exercises (routine_day_id, position) where not is_deleted;

create table fitness.workouts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  kind text not null check (kind in ('lift', 'cardio')),
  name text not null default '' check (char_length(name) <= 60),
  -- No foreign key: a workout keeps its day's id after the routine is replaced or deleted.
  routine_day_id uuid,
  started_at timestamptz not null,
  -- Null while the workout is going.
  ended_at timestamptz,
  note text not null default '' check (char_length(note) <= 200),
  calories_kcal integer check (calories_kcal between 0 and 5000),
  -- DECISION: estimates are marked and always editable — ADR-0002
  calories_source text check (calories_source in ('manual', 'formula', 'ai')),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint workouts_household_key unique (id, household_id),
  constraint workouts_ends_after_start check (ended_at is null or ended_at >= started_at),
  constraint workouts_calories_marked check ((calories_kcal is null) = (calories_source is null))
);
create index workouts_person_idx on fitness.workouts (person_id, started_at desc) where not is_deleted;
-- One workout at a time per person.
create unique index workouts_one_open_key
  on fitness.workouts (person_id) where ended_at is null and not is_deleted;
create unique index workouts_source_key
  on fitness.workouts (household_id, source, source_ref) where not is_deleted;

create table fitness.lift_sets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  workout_id uuid not null,
  exercise_id uuid not null,
  set_no integer not null check (set_no >= 1),
  reps integer not null check (reps between 0 and 100),
  weight_kg numeric(6, 2) not null check (weight_kg >= 0),
  done_at timestamptz not null default now(),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (workout_id, household_id) references fitness.workouts (id, household_id),
  foreign key (exercise_id, household_id) references fitness.exercises (id, household_id)
);
create index lift_sets_workout_idx on fitness.lift_sets (workout_id, set_no) where not is_deleted;
create index lift_sets_exercise_idx on fitness.lift_sets (exercise_id, done_at desc) where not is_deleted;
create unique index lift_sets_source_key
  on fitness.lift_sets (household_id, source, source_ref) where not is_deleted;

create table fitness.cardio_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  workout_id uuid not null,
  activity text not null
    check (activity in ('run', 'walk', 'cycle', 'row', 'swim', 'elliptical', 'hiit', 'other')),
  duration_seconds integer not null check (duration_seconds > 0),
  distance_meters integer check (distance_meters > 0),
  avg_heart_rate integer check (avg_heart_rate between 30 and 240),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (workout_id, household_id) references fitness.workouts (id, household_id)
);
create index cardio_entries_workout_idx on fitness.cardio_entries (workout_id) where not is_deleted;
create unique index cardio_entries_source_key
  on fitness.cardio_entries (household_id, source, source_ref) where not is_deleted;

-- The heaviest weight lifted for `reps` reps (usually 3); routines work out weights from it.
create table fitness.rep_maxes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  exercise_id uuid not null,
  reps integer not null default 3 check (reps between 1 and 10),
  weight_kg numeric(6, 2) not null check (weight_kg > 0),
  tested_on date not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (exercise_id, household_id) references fitness.exercises (id, household_id)
);
create index rep_maxes_person_idx
  on fitness.rep_maxes (person_id, exercise_id, tested_on desc) where not is_deleted;

-- Recorded by the person themselves; the app adapts training around them and gives no diagnosis.
create table fitness.injuries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  area text not null check (area in ('neck', 'shoulder', 'upper_back', 'lower_back', 'elbow',
    'wrist', 'hip', 'knee', 'ankle')),
  side text not null default 'both' check (side in ('left', 'right', 'both')),
  -- `avoid`: keep lifts that load the area out of routines. `careful`: keep them, lighter.
  level text not null check (level in ('avoid', 'careful')),
  note text not null default '' check (char_length(note) <= 200),
  started_on date not null,
  healed_on date,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint injuries_heals_after_start check (healed_on is null or healed_on >= started_on)
);
create index injuries_person_idx on fitness.injuries (person_id) where not is_deleted;

create table fitness.body_weights (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  measured_on date not null,
  weight_kg numeric(5, 2) not null check (weight_kg between 20 and 400),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create index body_weights_person_idx
  on fitness.body_weights (person_id, measured_on desc) where not is_deleted;
create unique index body_weights_source_key
  on fitness.body_weights (household_id, source, source_ref) where not is_deleted;

do $$
declare
  t text;
  person_check text := 'exists (
    select 1 from core.household_members m
    where m.household_id = %1$I.household_id and m.user_id = %1$I.person_id and not m.is_deleted)';
begin
  foreach t in array array['exercises', 'routines', 'routine_days', 'routine_exercises', 'workouts',
    'lift_sets', 'cardio_entries', 'rep_maxes', 'injuries', 'body_weights'] loop
    execute format(
      'create trigger touch_updated_at before update on fitness.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table fitness.%I enable row level security', t);
    execute format(
      'create policy members_select on fitness.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on fitness.%I to authenticated', t);
    execute format('grant all on fitness.%I to service_role', t);
  end loop;

  -- Shared or child rows: any member may write them.
  foreach t in array array['exercises', 'routine_days', 'routine_exercises', 'lift_sets',
    'cardio_entries'] loop
    execute format(
      'create policy members_insert on fitness.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on fitness.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
  end loop;

  -- One person's rows: that person must belong to the same household.
  foreach t in array array['routines', 'workouts', 'rep_maxes', 'injuries', 'body_weights'] loop
    execute format(
      'create policy members_insert on fitness.%1$I for insert to authenticated
         with check (core.is_household_member(household_id)
           and created_by = (select auth.uid()) and ' || person_check || ')', t);
    execute format(
      'create policy members_update on fitness.%1$I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id) and ' || person_check || ')', t);
  end loop;
end;
$$;
