-- Daily Calendar summaries on the phone (ADR-0010): today's plans at 7:30 AM and the next
-- 7 days at 9 PM, Singapore time. Each send is recorded first, so a person gets each summary
-- at most once a day even if a run is retried.
create table calendar.summary_sends (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  user_id uuid not null references auth.users (id),
  kind text not null check (kind in ('today', 'week')),
  -- The Singapore day the summary was sent on.
  for_date date not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index summary_sends_live_key
  on calendar.summary_sends (user_id, kind, for_date) where not is_deleted;

create trigger touch_updated_at before update on calendar.summary_sends
  for each row execute function core.touch_updated_at();

alter table calendar.summary_sends enable row level security;

-- Only the scheduled sender (service role) writes; a person can see their own sends.
create policy owner_select on calendar.summary_sends for select to authenticated
  using (user_id = (select auth.uid()) and core.is_household_member(household_id));
grant select on calendar.summary_sends to authenticated;
grant all on calendar.summary_sends to service_role;

-- pg_cron runs in UTC: 23:30 UTC is 7:30 AM and 13:00 UTC is 9 PM in Singapore.
select cron.schedule(
  'calendar-summary-today',
  '30 23 * * *',
  $$select core.call_cron_route('/api/cron/calendar-summary/today')$$
);
select cron.schedule(
  'calendar-summary-week',
  '0 13 * * *',
  $$select core.call_cron_route('/api/cron/calendar-summary/week')$$
);
