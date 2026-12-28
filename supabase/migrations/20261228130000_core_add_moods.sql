-- How each of you feels today, one face per person per day, for the hub's Mood widget (ADR-0025).
-- In core because it belongs to the hub, not to an app. Both of you see both faces (ADR-0013);
-- each sets only their own. Taking a face back is a soft delete (ADR-0003).
create table core.moods (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  user_id uuid not null default auth.uid() references auth.users (id),
  -- The person's own day, worked out from their time zone by the app.
  mood_on date not null,
  -- 1 is rough, 5 is great.
  mood smallint not null check (mood between 1 and 5),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

-- One live face per person per day; the index also serves the widget's read of a day.
create unique index moods_live_key
  on core.moods (household_id, mood_on, user_id) where not is_deleted;

create trigger touch_updated_at before update on core.moods
  for each row execute function core.touch_updated_at();

alter table core.moods enable row level security;

create policy members_select on core.moods for select to authenticated
  using (core.is_household_member(household_id));
create policy owner_insert on core.moods for insert to authenticated
  with check (core.is_household_member(household_id)
    and user_id = (select auth.uid()) and created_by = (select auth.uid()));
create policy owner_update on core.moods for update to authenticated
  using (user_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (user_id = (select auth.uid()) and core.is_household_member(household_id));

grant select, insert, update on core.moods to authenticated;
grant all on core.moods to service_role;
