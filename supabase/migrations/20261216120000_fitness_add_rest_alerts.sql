-- Rest timer alerts: when a rest between sets starts, the phone asks for a push when it ends, so
-- the alert arrives with the phone locked in a pocket (web timers stop when the screen is off).
-- One pending alert per person: a new rest replaces the last, Skip cancels it (ADR-0010 sender).

create table fitness.rest_alerts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null default auth.uid() references auth.users (id),
  -- No foreign key, as with workouts' routine day: an alert outlives nothing it points at.
  workout_id uuid not null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 60),
  due_at timestamptz not null,
  sent_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

create unique index rest_alerts_one_pending_key
  on fitness.rest_alerts (person_id) where sent_at is null and not is_deleted;
create index rest_alerts_due_idx
  on fitness.rest_alerts (due_at) where sent_at is null and not is_deleted;

create trigger touch_updated_at before update on fitness.rest_alerts
  for each row execute function core.touch_updated_at();

alter table fitness.rest_alerts enable row level security;

-- DECISION: private to the person, like ADR-0008's private rows: nobody needs to see the other
-- person's rest timer. The scheduled sender reads them with the service role (ADR-0010).
create policy owner_select on fitness.rest_alerts for select to authenticated
  using (person_id = (select auth.uid()) and core.is_household_member(household_id));
create policy owner_insert on fitness.rest_alerts for insert to authenticated
  with check (person_id = (select auth.uid()) and created_by = (select auth.uid())
    and core.is_household_member(household_id));
create policy owner_update on fitness.rest_alerts for update to authenticated
  using (person_id = (select auth.uid()))
  with check (person_id = (select auth.uid()) and core.is_household_member(household_id));

grant select, insert, update on fitness.rest_alerts to authenticated;
grant all on fitness.rest_alerts to service_role;

-- True when some alert is due. Alerts more than two minutes late are skipped: a buzz that late
-- is worse than none, and the person is most likely already lifting.
create function fitness.has_due_rest_alert()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from fitness.rest_alerts a
    where a.sent_at is null
      and not a.is_deleted
      and a.due_at <= now()
      and a.due_at > now() - interval '2 minutes'
  );
$$;

revoke execute on function fitness.has_due_rest_alert() from public, anon, authenticated;

-- Rests are 1 to 3 minutes, so a minute's schedule would be up to half the rest late. pg_cron
-- runs this check every 10 seconds; it calls the app only when an alert is due.
select cron.schedule(
  'fitness-rest-alerts',
  '10 seconds',
  $$select core.call_cron_route('/api/cron/fitness-rest') where fitness.has_due_rest_alert()$$
);
