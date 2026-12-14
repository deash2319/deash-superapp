begin;
select plan(10);

-- Fixtures: two members of one household, and an outsider.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

-- Member A picks light for Aligner.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.user_app_prefs (id, household_id, app_slug)
     values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'aligner') $$,
  'a member can save their preferences for an app');
select is(
  (select theme from core.user_app_prefs where id = '40000000-0000-0000-0000-000000000001'),
  'system', 'a new row follows the phone until the person picks');
select lives_ok(
  $$ update core.user_app_prefs set theme = 'light'
     where id = '40000000-0000-0000-0000-000000000001' $$,
  'a member can pick light');
select throws_ok(
  $$ update core.user_app_prefs set theme = 'blue'
     where id = '40000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'only system, light or dark can be saved');

-- Member B picks dark for the same app; A's choice stays as it was.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select lives_ok(
  $$ insert into core.user_app_prefs (household_id, app_slug, theme)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'dark') $$,
  'the other member keeps their own choice for the same app');
select is_empty(
  $$ update core.user_app_prefs set theme = 'dark'
     where id = '40000000-0000-0000-0000-000000000001' returning 1 $$,
  'a member cannot change the other member''s choice');
select is(
  (select theme from core.user_app_prefs where id = '40000000-0000-0000-0000-000000000001'),
  'light', 'the first member''s choice is unchanged');
select throws_ok(
  $$ delete from core.user_app_prefs $$, '42501', null, 'a choice cannot be hard deleted');

-- Outsider C sees and changes nothing.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';

select is((select count(*) from core.user_app_prefs), 0::bigint, 'an outsider sees no choices');
select throws_ok(
  $$ insert into core.user_app_prefs (household_id, app_slug, theme)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'dark') $$,
  '42501', null, 'an outsider cannot save a choice in the household');

select * from finish();
rollback;
