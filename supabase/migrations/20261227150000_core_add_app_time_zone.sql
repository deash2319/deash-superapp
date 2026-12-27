-- Each person's own time zone, so Calendar's daily summaries reach them at 7:30 AM and 9 PM where
-- they are, not where Singapore is (ADR-0010). The phone saves it when Calendar opens in a zone it
-- has not saved yet. Lives on core.user_app_prefs, which is already one row per person per app
-- with own-row writes (RLS) and soft delete, so no new table or policy is needed.
alter table core.user_app_prefs
  add column time_zone text check (char_length(time_zone) between 1 and 64);

comment on column core.user_app_prefs.time_zone is
  'The time zone this person last opened this app in, such as Asia/Singapore; null when not known yet.';

-- Every half hour, because 7:30 AM comes at a different moment in each time zone. The app sends
-- only to people for whom it is time, and each send is recorded first, so nobody gets two.
-- The two older jobs (calendar-summary-today, calendar-summary-week) stay until the app that knows
-- this route is live; until then the new route answers 404 and sends nothing.
select cron.schedule(
  'calendar-summary-due',
  '0,30 * * * *',
  $$select core.call_cron_route('/api/cron/calendar-summary/due')$$
);
