begin;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'lifter@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into fitness.rest_alerts (id, household_id, workout_id, exercise_name, due_at)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Bench press', now() + interval '90 seconds')$$,
  'a lifter can ask for a rest alert');
select throws_ok(
  $$insert into fitness.rest_alerts (household_id, workout_id, exercise_name, due_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Squat', now() + interval '2 minutes')$$,
  '23505', null, 'a person has one pending alert at a time');
select lives_ok(
  $$update fitness.rest_alerts set is_deleted = true, deleted_at = now()
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  'an alert can be cancelled (soft delete)');
select lives_ok(
  $$insert into fitness.rest_alerts (household_id, workout_id, exercise_name, due_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Squat', now() + interval '2 minutes')$$,
  'a cancelled alert makes room for the next');
select throws_ok(
  $$insert into fitness.rest_alerts (household_id, person_id, workout_id, exercise_name, due_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Squat', now())$$,
  '42501', null, 'nobody can ask for an alert on the other person''s phone');
select throws_ok(
  $$delete from fitness.rest_alerts$$, '42501', null, 'alerts are never hard deleted');

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is(
  (select count(*)::int from fitness.rest_alerts), 0,
  'the partner does not see the lifter''s rest alerts');
select is_empty(
  $$update fitness.rest_alerts set due_at = now() returning 1$$,
  'and cannot change them');

reset role;
select is(fitness.has_due_rest_alert(), false, 'nothing is due while every rest is still going');

select * from finish();
rollback;
