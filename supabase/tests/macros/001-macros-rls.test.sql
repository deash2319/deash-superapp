begin;
select plan(16);

-- Fixtures: two people share a household; the outsider does not.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'eater@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into macros.targets (id, household_id, calories, protein_g, carbs_g, fat_g)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      2200, 130, 250, 70)$$,
  'a member can set their targets');
select throws_ok(
  $$insert into macros.targets (household_id, calories, protein_g, carbs_g, fat_g)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2000, 100, 200, 60)$$,
  '23505', null, 'a person has one live set of targets');
select throws_ok(
  $$insert into macros.targets (household_id, person_id, calories, protein_g, carbs_g, fat_g)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
      2000, 100, 200, 60)$$,
  '42501', null, 'targets are only for someone in the household');
select lives_ok(
  $$update macros.targets set is_deleted = true, deleted_at = now()
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  'a member can soft delete targets');
select lives_ok(
  $$insert into macros.targets (household_id, calories, protein_g, carbs_g, fat_g)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2000, 100, 200, 60)$$,
  'soft-deleted targets make room for new ones');

select lives_ok(
  $$insert into macros.food_entries
      (id, household_id, eaten_on, meal, name, portion, calories, protein_g, carbs_g, fat_g,
       estimate_source, ai_confidence, source, source_ref)
    values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      current_date, 'lunch', 'Chicken rice', 'regular', 610, 28, 75, 21, 'ai', 'medium',
      'lockd', 'old-1')$$,
  'a member can log a food with an AI estimate');
select lives_ok(
  $$insert into macros.food_entries (household_id, person_id, eaten_on, meal, name, calories)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      current_date, 'snack', 'Apple', 95)$$,
  'a member can log a food for the other household member');
select throws_ok(
  $$insert into macros.food_entries (household_id, person_id, eaten_on, meal, name, calories)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
      current_date, 'snack', 'Apple', 95)$$,
  '42501', null, 'a food is only logged for someone in the household');
select throws_ok(
  $$insert into macros.food_entries (household_id, eaten_on, meal, name, calories)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'brunch', 'Toast', 200)$$,
  '23514', null, 'the meal is one of the four');
select throws_ok(
  $$insert into macros.food_entries (household_id, eaten_on, meal, name, calories)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'snack', 'Toast', -5)$$,
  '23514', null, 'calories are not negative');
select throws_ok(
  $$insert into macros.food_entries
      (household_id, eaten_on, meal, name, calories, ai_confidence)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'snack', 'Toast', 200, 'high')$$,
  '23514', null, 'only an AI estimate has a confidence');
select throws_ok(
  $$insert into macros.food_entries
      (household_id, eaten_on, meal, name, calories, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'lunch', 'Chicken rice', 610,
      'lockd', 'old-1')$$,
  '23505', null, 'an imported row is added only once');
select lives_ok(
  $$update macros.food_entries set is_deleted = true, deleted_at = now()
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'a member can soft delete a food');

select throws_ok($$delete from macros.targets$$, '42501', null,
  'nobody can hard delete targets');
select throws_ok($$delete from macros.food_entries$$, '42501', null,
  'nobody can hard delete a food');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty(
  $$select id from macros.targets union all select id from macros.food_entries$$,
  'an outsider sees nothing');

select * from finish();
rollback;
