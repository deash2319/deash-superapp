begin;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'two@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222');

select is(
  (select schedule from cron.job where jobname = 'calendar-summary-today'
     and command like '%core.call_cron_route(''/api/cron/calendar-summary/today'')%'),
  '30 23 * * *', 'today''s summary runs at 7:30 AM Singapore time');
select is(
  (select schedule from cron.job where jobname = 'calendar-summary-week'
     and command like '%core.call_cron_route(''/api/cron/calendar-summary/week'')%'),
  '0 13 * * *', 'the 7-day summary runs at 9 PM Singapore time');

insert into calendar.summary_sends (household_id, user_id, kind, for_date) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'today', '2026-12-15'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'today', '2026-12-15');

select throws_ok(
  $$insert into calendar.summary_sends (household_id, user_id, kind, for_date) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'today', '2026-12-15')$$,
  '23505', null, 'a person gets each summary once a day');
select lives_ok(
  $$insert into calendar.summary_sends (household_id, user_id, kind, for_date) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'week', '2026-12-15')$$,
  'the 7-day summary is counted apart from today''s');
select throws_ok(
  $$insert into calendar.summary_sends (household_id, user_id, kind, for_date) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'month', '2026-12-15')$$,
  '23514', null, 'only the two summaries exist');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is((select count(*)::int from calendar.summary_sends), 2, 'a person sees only their own sends');
select throws_ok(
  $$insert into calendar.summary_sends (household_id, user_id, kind, for_date) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'today', '2026-12-16')$$,
  '42501', null, 'only the scheduled sender records a send');
select throws_ok(
  $$update calendar.summary_sends set is_deleted = true$$,
  '42501', null, 'nobody signed in changes a send');
select throws_ok(
  $$delete from calendar.summary_sends$$,
  '42501', null, 'sends are never deleted');

select * from finish();
rollback;
