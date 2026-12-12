-- deashcal: the shared calendar. Badges say who an event is for; events can repeat;
-- seen marks drive "new since you were last here".
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
create schema calendar;
grant usage on schema calendar to authenticated, service_role;

-- Was `people` in the old app ('ash', 'deon', 'joint'). One badge per member plus one shared badge.
create table calendar.badges (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- The member this badge stands for; null for the shared "us" badge.
  member_id uuid references auth.users (id),
  name text not null check (char_length(name) between 1 and 20),
  colour text not null check (colour ~ '^#[0-9a-fA-F]{6}$'),
  position integer not null default 0,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  -- Lets events prove their badge is in the same household.
  constraint badges_household_key unique (id, household_id)
);
create unique index badges_live_member_key
  on calendar.badges (household_id, member_id) where member_id is not null and not is_deleted;
create unique index badges_one_shared_key
  on calendar.badges (household_id) where member_id is null and not is_deleted;
create unique index badges_source_key
  on calendar.badges (household_id, source, source_ref) where not is_deleted;

-- All-day and half-of-day events start at local midnight (Asia/Singapore for the import), as in the old app.
create table calendar.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  badge_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  is_all_day boolean not null default false,
  -- 'am' or 'pm' for events with no exact time. Was `period`.
  day_period text check (day_period in ('am', 'pm')),
  starts_at timestamptz not null,
  -- All-day: midnight of the last day. Timed: the end time. Null when open-ended.
  ends_at timestamptz,
  recurrence text check (recurrence in ('daily', 'weekly', 'monthly', 'yearly')),
  -- Last day a repeat can fall on; null repeats forever. Was `recurrence_until`.
  recurs_until date,
  -- Days removed from a series ("delete this one"). Was `skip_dates`.
  skipped_dates date[] not null default '{}',
  location text check (char_length(location) <= 200),
  notes text check (char_length(notes) <= 2000),
  link text check (link ~* '^https?://' and char_length(link) <= 500),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (badge_id, household_id) references calendar.badges (id, household_id),
  constraint events_household_key unique (id, household_id),
  constraint events_all_day_has_no_period check (not (is_all_day and day_period is not null)),
  constraint events_ends_after_start check (ends_at is null or ends_at >= starts_at),
  constraint events_until_needs_repeat check (recurs_until is null or recurrence is not null)
);
create index events_household_starts_idx
  on calendar.events (household_id, starts_at) where not is_deleted;
create index events_repeating_idx
  on calendar.events (household_id) where recurrence is not null and not is_deleted;
create unique index events_source_key
  on calendar.events (household_id, source, source_ref) where not is_deleted;

-- Was `event_acks`: who has acknowledged an event the other person added.
create table calendar.event_seen (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  event_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (event_id, household_id) references calendar.events (id, household_id)
);
create unique index event_seen_live_key
  on calendar.event_seen (event_id, user_id) where not is_deleted;
create index event_seen_user_idx on calendar.event_seen (user_id) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array['badges', 'events', 'event_seen'] loop
    execute format(
      'create trigger touch_updated_at before update on calendar.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table calendar.%I enable row level security', t);
    execute format(
      'create policy members_select on calendar.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on calendar.%I to authenticated', t);
    execute format('grant all on calendar.%I to service_role', t);
  end loop;
end;
$$;

-- A member's badge must point at someone in the same household.
create policy members_insert on calendar.badges for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (
      member_id is null
      or exists (
        select 1 from core.household_members m
        where m.household_id = badges.household_id and m.user_id = badges.member_id and not m.is_deleted
      )
    )
  );
create policy members_update on calendar.badges for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and (
      member_id is null
      or exists (
        select 1 from core.household_members m
        where m.household_id = badges.household_id and m.user_id = badges.member_id and not m.is_deleted
      )
    )
  );

create policy members_insert on calendar.events for insert to authenticated
  with check (core.is_household_member(household_id) and created_by = (select auth.uid()));
create policy members_update on calendar.events for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id));

-- Each person marks only their own events as seen.
create policy members_insert on calendar.event_seen for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and user_id = (select auth.uid())
  );
create policy members_update on calendar.event_seen for update to authenticated
  using (core.is_household_member(household_id) and user_id = (select auth.uid()))
  with check (core.is_household_member(household_id) and user_id = (select auth.uid()));
