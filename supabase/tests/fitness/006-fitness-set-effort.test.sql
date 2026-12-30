begin;
select plan(3);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into fitness.exercises (id, household_id, name, category)
  values ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Row', 'pull');
insert into fitness.workouts (id, household_id, person_id, kind, name, started_at)
  values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', 'lift', 'Pull', now());

select lives_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg, effort)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 1, 8, 40, 'hard')$$,
  'a set keeps how hard it was');
select lives_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 2, 8, 40)$$,
  'and need not say');
select throws_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg, effort)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 3, 8, 40, 'brutal')$$,
  '23514', null, 'effort comes from the list');

select * from finish();
rollback;
