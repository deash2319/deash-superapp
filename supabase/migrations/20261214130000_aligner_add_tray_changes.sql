-- Aligner Tracker: every tray change is kept, so a past day can show the tray worn that day.
-- Until now only the tray in use and when it started were stored, so every past day showed
-- today's tray. A row is added each time the wearer presses "Start tray N" (and at setup).
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create table aligner.tray_changes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  treatment_id uuid not null,
  -- The tray put in at `started_at`; it is worn until the next change.
  tray integer not null check (tray >= 1),
  started_at timestamptz not null,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (treatment_id, household_id) references aligner.treatments (id, household_id)
);
create index tray_changes_treatment_idx
  on aligner.tray_changes (treatment_id, started_at) where not is_deleted;
create unique index tray_changes_source_key
  on aligner.tray_changes (household_id, source, source_ref) where not is_deleted;

create trigger touch_updated_at before update on aligner.tray_changes
  for each row execute function core.touch_updated_at();
alter table aligner.tray_changes enable row level security;

-- The household can read every wearer's changes (view only); only the wearer records them,
-- the same rule as breaks and check-ins (20261214120000_aligner_wearer_only_writes).
create policy members_select on aligner.tray_changes for select to authenticated
  using (core.is_household_member(household_id));
create policy wearer_insert on aligner.tray_changes for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and aligner.is_wearer_of(treatment_id)
  );
create policy wearer_update on aligner.tray_changes for update to authenticated
  using (core.is_household_member(household_id) and aligner.is_wearer_of(treatment_id))
  with check (core.is_household_member(household_id) and aligner.is_wearer_of(treatment_id));

-- No DELETE grant: rows are marked deleted instead.
grant select, insert, update on aligner.tray_changes to authenticated;
grant all on aligner.tray_changes to service_role;

-- Backfill what the treatments already say: tray 1 from the treatment's start, and the tray in
-- use from when it started. Trays in between were never recorded, so they can't be added.
-- A function so the pgTAP test can run it on its own fixtures. Safe to run twice: the source
-- key skips rows that are already there.
create function aligner.backfill_tray_changes() returns void
language sql security definer set search_path = '' as $$
  insert into aligner.tray_changes
    (household_id, treatment_id, tray, started_at, source, source_ref, created_by)
  select household_id, id, 1, started_at, 'backfill', id::text || ':1', wearer_id
  from aligner.treatments
  where not is_deleted
    and (current_tray = 1 or started_at < tray_started_at)
  on conflict (household_id, source, source_ref) where not is_deleted do nothing;

  insert into aligner.tray_changes
    (household_id, treatment_id, tray, started_at, source, source_ref, created_by)
  select household_id, id, current_tray, tray_started_at, 'backfill',
    id::text || ':' || current_tray, wearer_id
  from aligner.treatments
  where not is_deleted
    and current_tray > 1
  on conflict (household_id, source, source_ref) where not is_deleted do nothing;
$$;

revoke execute on function aligner.backfill_tray_changes() from public, anon, authenticated;
grant execute on function aligner.backfill_tray_changes() to service_role;

select aligner.backfill_tray_changes();
