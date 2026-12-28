begin;
select plan(14);

-- Fixtures: two members of one household, and an outsider with a home of their own.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Home'),
  ('10000000-0000-0000-0000-000000000002', 'Other');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.moods (household_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-28', 4) $$,
  'a member can say how they feel');
select throws_ok(
  $$ insert into core.moods (household_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-28', 2) $$,
  '23505', null, 'one live face per person per day');
select lives_ok($$ update core.moods set mood = 5 $$, 'they can change their mind');
select throws_ok($$ update core.moods set mood = 6 $$, '23514', null, 'only the five faces');
select lives_ok(
  $$ insert into core.moods (household_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-29', 3) $$,
  'the next day is a new face');
select throws_ok(
  $$ insert into core.moods (household_id, user_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', '2026-12-28', 1) $$,
  '42501', null, 'nobody says how the other person feels');
select throws_ok(
  $$ insert into core.moods (household_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000002', '2026-12-28', 1) $$,
  '42501', null, 'nor in a household they are not in');
select throws_ok($$ delete from core.moods $$, '42501', null, 'never hard deleted');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is(
  (select mood from core.moods where mood_on = '2026-12-28'), 5::smallint,
  'the other member sees it');
select is_empty($$ update core.moods set mood = 1 returning 1 $$, 'and cannot change it');
select lives_ok(
  $$ insert into core.moods (household_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-28', 2) $$,
  'they have their own face for the same day');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from core.moods), 0, 'an outsider sees nothing');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update core.moods set is_deleted = true, deleted_at = now(), deleted_by = auth.uid()
  where user_id = auth.uid();
select is(
  (select count(*)::int from core.moods where not is_deleted and user_id = auth.uid()), 0,
  'a face taken back is gone from the default read');
select lives_ok(
  $$ insert into core.moods (household_id, mood_on, mood)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-28', 1) $$,
  'and another can be picked that day');

select * from finish();
rollback;
