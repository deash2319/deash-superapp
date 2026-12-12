-- Aligner Tracker: one treatment per wearer, the times the aligners were out, and weekly photos.
-- Aligners count as worn unless an out break covers the time, as in the old app.
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create schema aligner;
grant usage on schema aligner to authenticated, service_role;

-- Was `settings` in the old app (one row per user).
create table aligner.treatments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- The person wearing the aligners; the other household member can see the treatment too.
  wearer_id uuid not null default auth.uid() references auth.users (id),
  started_at timestamptz not null,
  tray_started_at timestamptz not null,
  total_trays integer not null default 23 check (total_trays >= 1),
  current_tray integer not null default 1 check (current_tray >= 1),
  days_per_tray integer not null default 7 check (days_per_tray >= 1),
  extra_days integer not null default 0 check (extra_days >= 0),
  goal_hours numeric(4, 1) not null default 22 check (goal_hours > 0 and goal_hours <= 24),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint treatments_current_within_total check (current_tray <= total_trays),
  -- Lets breaks and check-ins prove they belong to the same household as their treatment.
  constraint treatments_household_key unique (id, household_id)
);
create unique index treatments_live_wearer_key
  on aligner.treatments (household_id, wearer_id) where not is_deleted;
create unique index treatments_source_key
  on aligner.treatments (household_id, source, source_ref) where not is_deleted;

create table aligner.out_breaks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  treatment_id uuid not null,
  started_at timestamptz not null,
  -- Null while the aligners are still out.
  ended_at timestamptz,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (treatment_id, household_id) references aligner.treatments (id, household_id),
  constraint out_breaks_ends_after_start check (ended_at is null or ended_at > started_at)
);
create index out_breaks_treatment_idx
  on aligner.out_breaks (treatment_id, started_at) where not is_deleted;
-- The aligners can only be out once at a time.
create unique index out_breaks_one_open_key
  on aligner.out_breaks (treatment_id) where ended_at is null and not is_deleted;
create unique index out_breaks_source_key
  on aligner.out_breaks (household_id, source, source_ref) where not is_deleted;

create table aligner.photo_checkins (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  treatment_id uuid not null,
  taken_on date not null,
  note text check (char_length(note) <= 200),
  -- Object paths in the `aligner-photos` bucket: <household_id>/<treatment_id>/<file>.jpg
  left_path text,
  front_path text,
  right_path text,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (treatment_id, household_id) references aligner.treatments (id, household_id),
  constraint photo_checkins_has_photo
    check (coalesce(left_path, front_path, right_path) is not null)
);
create index photo_checkins_treatment_idx
  on aligner.photo_checkins (treatment_id, taken_on) where not is_deleted;
create unique index photo_checkins_source_key
  on aligner.photo_checkins (household_id, source, source_ref) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array['treatments', 'out_breaks', 'photo_checkins'] loop
    execute format(
      'create trigger touch_updated_at before update on aligner.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table aligner.%I enable row level security', t);
    execute format(
      'create policy members_select on aligner.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on aligner.%I to authenticated', t);
    execute format('grant all on aligner.%I to service_role', t);
  end loop;

  foreach t in array array['out_breaks', 'photo_checkins'] loop
    execute format(
      'create policy members_insert on aligner.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on aligner.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
  end loop;
end;
$$;

-- A treatment's wearer must belong to the same household.
create policy members_insert on aligner.treatments for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and exists (
      select 1 from core.household_members m
      where m.household_id = treatments.household_id
        and m.user_id = treatments.wearer_id
        and not m.is_deleted
    )
  );
create policy members_update on aligner.treatments for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and exists (
      select 1 from core.household_members m
      where m.household_id = treatments.household_id
        and m.user_id = treatments.wearer_id
        and not m.is_deleted
    )
  );

-- Private photo bucket. The first folder of each path is the household, which decides access.
-- No delete or update policy: a replaced photo is uploaded under a new path.
insert into storage.buckets (id, name, public) values ('aligner-photos', 'aligner-photos', false);

create policy aligner_photos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'aligner-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
create policy aligner_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'aligner-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
