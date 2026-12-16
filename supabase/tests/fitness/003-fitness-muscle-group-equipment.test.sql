begin;
select plan(5);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into fitness.exercises (household_id, name, category, muscle_group, equipment)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bench press', 'push', 'chest', 'barbell')$$,
  'an exercise has a muscle group and equipment');
select lives_ok(
  $$insert into fitness.exercises (household_id, name, category, muscle_group, equipment)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bench press', 'push', 'chest', 'dumbbell')$$,
  'the same name can be used with other equipment');
select throws_ok(
  $$insert into fitness.exercises (household_id, name, category, muscle_group, equipment)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bench PRESS', 'push', 'chest', 'barbell')$$,
  '23505', null, 'but not twice with the same equipment');
select throws_ok(
  $$insert into fitness.exercises (household_id, name, category, muscle_group)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Pec deck', 'push', 'pecs')$$,
  '23514', null, 'muscle groups come from the list');
select lives_ok(
  $$insert into fitness.exercises (household_id, name, category)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Pec deck', 'push')$$,
  'a writer that does not know the new columns still works (equipment: other)');

select * from finish();
rollback;
