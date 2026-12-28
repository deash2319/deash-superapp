-- Aligner Tracker: what the AI read from comparing two weeks' photos, saved so it shows again
-- without another call. At most one standing comparison per pair; "Run again" marks the old
-- one deleted and adds a new row.
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
-- Unlike every other aligner table, any household member can add and replace a comparison,
-- not only the wearer (Deon approved this on 14 Dec): it reads the photos and changes nothing
-- about the treatment, so the view-only partner can run it too.
create table aligner.photo_comparisons (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  treatment_id uuid not null,
  -- Always the earlier week first, so a pair has one order.
  earlier_checkin_id uuid not null references aligner.photo_checkins (id),
  later_checkin_id uuid not null references aligner.photo_checkins (id),
  -- The summary, the overall read and the notes per angle; checked by the app on the way back.
  reading jsonb not null check (jsonb_typeof(reading) = 'object'),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (treatment_id, household_id) references aligner.treatments (id, household_id),
  constraint photo_comparisons_two_weeks check (earlier_checkin_id <> later_checkin_id)
);
create unique index photo_comparisons_pair_key
  on aligner.photo_comparisons (earlier_checkin_id, later_checkin_id) where not is_deleted;

create trigger touch_updated_at before update on aligner.photo_comparisons
  for each row execute function core.touch_updated_at();
alter table aligner.photo_comparisons enable row level security;

create policy members_select on aligner.photo_comparisons for select to authenticated
  using (core.is_household_member(household_id));
-- Both weeks must be check-ins of this treatment in this household.
create policy members_insert on aligner.photo_comparisons for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and exists (
      select 1 from aligner.photo_checkins c
      where c.id = earlier_checkin_id
        and c.household_id = photo_comparisons.household_id
        and c.treatment_id = photo_comparisons.treatment_id
    )
    and exists (
      select 1 from aligner.photo_checkins c
      where c.id = later_checkin_id
        and c.household_id = photo_comparisons.household_id
        and c.treatment_id = photo_comparisons.treatment_id
    )
  );
create policy members_update on aligner.photo_comparisons for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id));

-- No DELETE grant: rows are marked deleted instead.
grant select, insert, update on aligner.photo_comparisons to authenticated;
grant all on aligner.photo_comparisons to service_role;
