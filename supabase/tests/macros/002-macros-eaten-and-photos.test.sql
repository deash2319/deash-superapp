begin;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'eater@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Other');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '22222222-2222-2222-2222-222222222222');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into macros.food_entries
      (id, household_id, eaten_on, meal, name, calories, estimate_source, eaten_percent, photo_path)
    values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      current_date, 'lunch', 'Chicken rice', 450, 'ai', 75,
      '2026/cccccccc-cccc-cccc-cccc-cccccccccccc.jpg')$$,
  'an entry keeps how much was eaten and its photo');
select throws_ok(
  $$update macros.food_entries set eaten_percent = 0
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  '23514', null, 'something was eaten');
select throws_ok(
  $$update macros.food_entries set eaten_percent = 110
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  '23514', null, 'no more than all of it');
select throws_ok(
  $$update macros.food_entries set eaten_percent = 72
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  '23514', null, 'in steps of 5%');
select throws_ok(
  $$update macros.food_entries set photo_path = '../dddddddd/x.jpg'
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  '23514', null, 'a photo path stays inside the household folder');
select lives_ok(
  $$insert into macros.food_entries (household_id, eaten_on, meal, name, calories, photo_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'dinner', 'Chicken rice again',
      450, '2026/cccccccc-cccc-cccc-cccc-cccccccccccc.jpg')$$,
  'a meal logged again can share the photo');

select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('macros-photos', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/2026/a.jpg')$$,
  'a member can upload into their household folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('macros-photos', 'dddddddd-dddd-dddd-dddd-dddddddddddd/2026/a.jpg')$$,
  '42501', null, 'nobody can upload into another household folder');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'macros-photos'),
  0, 'another household sees none of the photos');

select * from finish();
rollback;
