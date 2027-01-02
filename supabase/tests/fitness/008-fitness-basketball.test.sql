begin;
select plan(7);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into fitness.workouts (id, household_id, person_id, kind, name, started_at, ended_at)
  values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', 'cardio', 'Basketball', now() - interval '1 hour', now());

select lives_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, intensity, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'basketball', 14400, 'hard', 60)$$,
  'basketball keeps the share of time spent moving');
select lives_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'other', 3600, 50)$$,
  'so does any other stop-start sport');
select lives_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'other', 3600)$$,
  'entries from before have none, and stay allowed');
select lives_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, dance_style, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'dance', 3600, 'class', 60)$$,
  'a dance still keeps its type and share');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, dance_style)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'basketball', 3600, 'class')$$,
  '23514', null, 'only a dance has a type');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'hiit', 1200, 50)$$,
  '23514', null, 'intervals have no share: their pauses are counted already');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'basketball', 1200, 5)$$,
  '23514', null, 'the share is at least 10');

select * from finish();
rollback;
