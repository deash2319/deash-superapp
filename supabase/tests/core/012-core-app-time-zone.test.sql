begin;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

select is(
  (select schedule from cron.job where jobname = 'calendar-summary-due'
     and command like '%core.call_cron_route(''/api/cron/calendar-summary/due'')%'),
  '0,30 * * * *', 'summaries are looked at every half hour');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.user_app_prefs (id, household_id, app_slug)
     values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'calendar') $$,
  'a row needs no time zone');
select lives_ok(
  $$ update core.user_app_prefs set time_zone = 'Europe/London'
     where id = '40000000-0000-0000-0000-000000000001' $$,
  'a member can save their time zone');
select throws_ok(
  $$ update core.user_app_prefs set time_zone = ''
     where id = '40000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'an empty time zone is refused');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is_empty(
  $$ update core.user_app_prefs set time_zone = 'Asia/Tokyo'
     where id = '40000000-0000-0000-0000-000000000001' returning 1 $$,
  'a member cannot change the other member''s time zone');
select is(
  (select time_zone from core.user_app_prefs where id = '40000000-0000-0000-0000-000000000001'),
  'Europe/London', 'the first member''s time zone is unchanged');

select * from finish();
rollback;
