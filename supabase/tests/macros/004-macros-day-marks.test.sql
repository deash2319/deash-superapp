begin;
select plan(12);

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
  $$insert into macros.day_marks (household_id, marked_on, said, meal) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-21', 'skipped', 'breakfast'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-21', 'skipped', 'dinner'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-21', 'all', null)$$,
  'a day can have a mark for each main meal and one about the whole day');
select throws_ok(
  $$insert into macros.day_marks (household_id, marked_on, said, meal)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-21', 'skipped', 'dinner')$$,
  '23505', null, 'a meal is skipped once');
select throws_ok(
  $$insert into macros.day_marks (household_id, marked_on, said)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-21', 'out')$$,
  '23505', null, 'a day has one answer at a time');
select lives_ok(
  $$update macros.day_marks set is_deleted = true, deleted_at = now() where said = 'all'$$,
  'an answer can be taken back');
select lives_ok(
  $$insert into macros.day_marks (household_id, marked_on, said)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-21', 'out')$$,
  'and another given');
select throws_ok(
  $$insert into macros.day_marks (household_id, marked_on, said, meal)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-22', 'skipped', 'snack')$$,
  '23514', null, 'a snack is not a meal to skip');
select throws_ok(
  $$insert into macros.day_marks (household_id, marked_on, said)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-22', 'skipped')$$,
  '23514', null, 'a skip names its meal');
select throws_ok(
  $$insert into macros.day_marks (household_id, person_id, marked_on, said) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      '2026-12-22', 'out')$$,
  '42501', null, 'nobody marks the other person’s day');
select throws_ok($$delete from macros.day_marks$$, '42501', null, 'nobody can hard delete a mark');

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is(
  (select count(*)::int from macros.day_marks where not is_deleted), 3,
  'the household sees the marks');
update macros.day_marks set is_deleted = true;
select is(
  (select count(*)::int from macros.day_marks where not is_deleted), 3,
  'but cannot take them back');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select id from macros.day_marks$$, 'an outsider sees nothing');

select * from finish();
rollback;
