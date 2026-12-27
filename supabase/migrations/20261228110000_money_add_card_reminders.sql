-- Phone reminders for Money's card checks (ADR-0010, ADR-0023): the bill each month, the annual
-- fee waiver each year, and a new card before the old one expires. Both of you get them, at
-- 9 AM where each of you is, on the day a check is due and again 3 days later if nobody has
-- ticked it off. Each send is recorded before it goes, so nobody gets the same reminder twice.
-- Additive only: one new table and one schedule.

create table money.card_reminder_sends (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- Who the reminder went to.
  user_id uuid not null references auth.users (id),
  card_id uuid not null,
  kind text not null check (kind in ('bill', 'fee', 'expiry')),
  period text not null,
  -- 0: on the day the check is due; 3: three days later, if it is still not done.
  round smallint not null check (round in (0, 3)),
  -- The day it was sent on, where that person was.
  for_date date not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (card_id, household_id) references money.cards (id, household_id)
);
create unique index card_reminder_sends_live_key
  on money.card_reminder_sends (user_id, card_id, kind, period, round) where not is_deleted;

create trigger touch_updated_at before update on money.card_reminder_sends
  for each row execute function core.touch_updated_at();

alter table money.card_reminder_sends enable row level security;

-- Only the scheduled sender (service role) writes; a person can see what was sent to them.
create policy owner_select on money.card_reminder_sends for select to authenticated
  using (user_id = (select auth.uid()) and core.is_household_member(household_id));
grant select on money.card_reminder_sends to authenticated;
grant all on money.card_reminder_sends to service_role;

-- Every half hour, because 9 AM comes at a different moment in each time zone. The app sends
-- only to people for whom it is past 9 AM on the day a check is due.
select cron.schedule(
  'money-card-reminders',
  '0,30 * * * *',
  $$select core.call_cron_route('/api/cron/money-card-reminders')$$
);
