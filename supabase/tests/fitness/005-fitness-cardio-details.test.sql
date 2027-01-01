begin;
select plan(8);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into fitness.workouts (id, household_id, person_id, kind, name, started_at, ended_at)
  values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', 'cardio', 'Dance', now() - interval '1 hour', now());

select lives_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, intensity, dance_style, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'dance', 3600, 'hard', 'cypher', 30)$$,
  'a dance session keeps its type, intensity and share of dancing');
select lives_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'run', 1200)$$,
  'older entries need none of it');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'teleport', 1200)$$,
  '23514', null, 'activities still come from the list');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, intensity)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'run', 1200, 'brutal')$$,
  '23514', null, 'intensity comes from the list');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, dance_style)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'dance', 1200, 'polka')$$,
  '23514', null, 'dance types come from the list');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'dance', 1200, 0)$$,
  '23514', null, 'the share of dancing is at least 10');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'dance', 1200, 101)$$,
  '23514', null, 'the share of dancing is at most 100');
select throws_ok(
  $$insert into fitness.cardio_entries (household_id, workout_id, activity, duration_seconds, active_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001', 'run', 1200, 50)$$,
  '23514', null, 'a run has no share: it goes by its speed');

select * from finish();
rollback;
