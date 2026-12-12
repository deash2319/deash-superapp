begin;
select plan(46);

-- Fixtures: the lifter and their partner share a household; the outsider does not.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'lifter@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Exercises are shared by the household.
select lives_ok(
  $$insert into fitness.exercises (id, household_id, name, category, loaded_areas, library_key)
    values ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Bench press', 'push', '{shoulder,elbow,wrist}', 'bench_press')$$,
  'a member can add an exercise');
select throws_ok(
  $$insert into fitness.exercises (household_id, name, category)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'BENCH PRESS', 'push')$$,
  '23505', null, 'exercise names are unique in a household, ignoring case');
select throws_ok(
  $$insert into fitness.exercises (household_id, name, category, loaded_areas)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Toe press', 'legs', '{toe}')$$,
  '23514', null, 'loaded areas come from the known list');

-- Routines: one active routine per person, for someone in the household.
select lives_ok(
  $$insert into fitness.routines (id, household_id, name, goal, days_per_week, started_on)
    values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Push pull legs', 'strength', 3, current_date)$$,
  'a member can start a routine');
select throws_ok(
  $$insert into fitness.routines (household_id, name, goal, days_per_week, started_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Second', 'muscle', 4, current_date)$$,
  '23505', null, 'a person follows one routine at a time');
select throws_ok(
  $$insert into fitness.routines (household_id, person_id, name, goal, days_per_week, started_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
      'Theirs', 'general', 2, current_date)$$,
  '42501', null, 'a routine belongs to someone in the household');
select lives_ok(
  $$insert into fitness.routine_days (id, household_id, routine_id, position, name)
    values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'bbbbbbbb-0000-0000-0000-000000000001', 0, 'Push')$$,
  'a member can add a routine day');
select lives_ok(
  $$insert into fitness.routine_exercises
      (household_id, routine_day_id, exercise_id, position, sets, reps_low, reps_high, target_kg)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 0, 3, 6, 8, 57.5)$$,
  'a member can plan an exercise on a day');
select throws_ok(
  $$insert into fitness.routine_exercises
      (household_id, routine_day_id, exercise_id, position, sets, reps_low, reps_high)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 1, 3, 10, 8)$$,
  '23514', null, 'the rep range runs low to high');

-- Workouts: one open at a time per person; calories always say where they came from.
select lives_ok(
  $$insert into fitness.workouts (id, household_id, kind, name, started_at)
    values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'lift', 'Push', now() - interval '1 hour')$$,
  'a member can start a workout');
select throws_ok(
  $$insert into fitness.workouts (household_id, kind, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'lift', now())$$,
  '23505', null, 'a person has one open workout at a time');
select throws_ok(
  $$insert into fitness.workouts (household_id, kind, started_at, ended_at, calories_kcal)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cardio', now() - interval '1 day',
      now() - interval '23 hours', 300)$$,
  '23514', null, 'calories are marked as typed, worked out or estimated');
select lives_ok(
  $$insert into fitness.lift_sets (household_id, workout_id, exercise_id, set_no, reps, weight_kg)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000001',
      'eeeeeeee-0000-0000-0000-000000000001', 1, 8, 60)$$,
  'a member can log a set');
select lives_ok(
  $$insert into fitness.workouts
      (id, household_id, kind, started_at, ended_at, calories_kcal, calories_source)
    values ('dddddddd-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'cardio', now() - interval '1 day', now() - interval '23 hours', 216, 'formula')$$,
  'a member can log a finished cardio workout');
select lives_ok(
  $$insert into fitness.cardio_entries
      (household_id, workout_id, activity, duration_seconds, distance_meters)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-0000-0000-0000-000000000002',
      'run', 1210, 3000)$$,
  'a member can log a run');
select lives_ok(
  $$insert into fitness.workouts
      (household_id, kind, started_at, ended_at, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cardio', now() - interval '3 days',
      now() - interval '3 days' + interval '20 minutes', 'lockd', 'old-run-1')$$,
  'a member can import an old workout');
select throws_ok(
  $$insert into fitness.workouts
      (household_id, kind, started_at, ended_at, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cardio', now() - interval '3 days',
      now() - interval '3 days' + interval '20 minutes', 'lockd', 'old-run-1')$$,
  '23505', null, 'an imported workout is added only once');
select lives_ok(
  $$update fitness.workouts set is_deleted = true, deleted_at = now()
    where id = 'dddddddd-0000-0000-0000-000000000001'$$,
  'a member can soft delete a workout');
select lives_ok(
  $$insert into fitness.workouts (household_id, kind, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'lift', now())$$,
  'a soft-deleted open workout no longer counts as open');

-- Maxes, injuries and body weight belong to one person.
select lives_ok(
  $$insert into fitness.rep_maxes (household_id, exercise_id, weight_kg, tested_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'eeeeeeee-0000-0000-0000-000000000001',
      70, current_date)$$,
  'a member can record a 3-rep max');
select throws_ok(
  $$insert into fitness.rep_maxes (household_id, exercise_id, reps, weight_kg, tested_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'eeeeeeee-0000-0000-0000-000000000001',
      12, 50, current_date)$$,
  '23514', null, 'a max is for 10 reps or fewer');
select lives_ok(
  $$insert into fitness.injuries (id, household_id, area, side, level, started_on)
    values ('ffffffff-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'shoulder', 'left', 'careful', current_date - 30)$$,
  'a member can record an injury');
select throws_ok(
  $$insert into fitness.injuries (household_id, area, level, started_on, healed_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'knee', 'avoid', current_date,
      current_date - 1)$$,
  '23514', null, 'an injury heals after it starts');
select lives_ok(
  $$insert into fitness.body_weights (household_id, person_id, measured_on, weight_kg)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      current_date, 62.4)$$,
  'a member can log a body weight for their partner');
select throws_ok(
  $$insert into fitness.body_weights (household_id, person_id, measured_on, weight_kg)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
      current_date, 80)$$,
  '42501', null, 'a body weight belongs to someone in the household');
select lives_ok(
  $$update fitness.injuries set is_deleted = true, deleted_at = now()
    where id = 'ffffffff-0000-0000-0000-000000000001'$$,
  'a member can soft delete an injury');

select throws_ok($$delete from fitness.exercises$$, '42501', null, 'nobody can hard delete exercises');
select throws_ok($$delete from fitness.routines$$, '42501', null, 'nobody can hard delete routines');
select throws_ok($$delete from fitness.routine_days$$, '42501', null, 'nobody can hard delete routine days');
select throws_ok($$delete from fitness.routine_exercises$$, '42501', null, 'nobody can hard delete routine exercises');
select throws_ok($$delete from fitness.workouts$$, '42501', null, 'nobody can hard delete workouts');
select throws_ok($$delete from fitness.lift_sets$$, '42501', null, 'nobody can hard delete lift sets');
select throws_ok($$delete from fitness.cardio_entries$$, '42501', null, 'nobody can hard delete cardio entries');
select throws_ok($$delete from fitness.rep_maxes$$, '42501', null, 'nobody can hard delete rep maxes');
select throws_ok($$delete from fitness.injuries$$, '42501', null, 'nobody can hard delete injuries');
select throws_ok($$delete from fitness.body_weights$$, '42501', null, 'nobody can hard delete body weights');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select * from fitness.exercises$$, 'an outsider sees no exercises');
select is_empty($$select * from fitness.routines$$, 'an outsider sees no routines');
select is_empty($$select * from fitness.routine_days$$, 'an outsider sees no routine days');
select is_empty($$select * from fitness.routine_exercises$$, 'an outsider sees no routine exercises');
select is_empty($$select * from fitness.workouts$$, 'an outsider sees no workouts');
select is_empty($$select * from fitness.lift_sets$$, 'an outsider sees no lift sets');
select is_empty($$select * from fitness.cardio_entries$$, 'an outsider sees no cardio entries');
select is_empty($$select * from fitness.rep_maxes$$, 'an outsider sees no rep maxes');
select is_empty($$select * from fitness.injuries$$, 'an outsider sees no injuries');
select is_empty($$select * from fitness.body_weights$$, 'an outsider sees no body weights');

select * from finish();
rollback;
