begin;
select plan(6);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into fitness.exercises (id, household_id, name, category)
  values ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Row', 'pull');
select is(
  (select measure from fitness.exercises where id = 'eeeeeeee-0000-0000-0000-000000000001'),
  'reps', 'an exercise is weight and reps unless it says otherwise');

select lives_ok(
  $$insert into fitness.exercises (id, household_id, name, category, measure)
    values ('eeeeeeee-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Plank', 'core', 'time')$$,
  'an exercise can be measured in time');
select throws_ok(
  $$insert into fitness.exercises (household_id, name, category, measure)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Hang', 'pull', 'distance')$$,
  '23514', null, 'measures come from the list');

insert into fitness.workouts (id, household_id, person_id, kind, name, started_at)
  values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', 'lift', 'Core', now());

select lives_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg, duration_seconds)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000002', 1, 0, 0, 45)$$,
  'a timed set keeps its seconds');
select throws_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg, duration_seconds)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000002', 2, 0, 0, 0)$$,
  '23514', null, 'a hold is at least a second');
select lives_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 1, 8, 40)$$,
  'a weight and reps set needs no seconds');

select * from finish();
rollback;
