begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.user_app_prefs (id, household_id, app_slug)
     values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'calendar') $$,
  'a row needs no view settings');
select results_eq(
  $$ select laptop_layout, shows_free_evenings from core.user_app_prefs
     where id = '40000000-0000-0000-0000-000000000001' $$,
  $$ values ('wide'::text, false) $$,
  'it starts wide, with free evenings off');
select lives_ok(
  $$ update core.user_app_prefs set laptop_layout = 'phone', shows_free_evenings = true
     where id = '40000000-0000-0000-0000-000000000001' $$,
  'a member can save their own');
select throws_ok(
  $$ update core.user_app_prefs set laptop_layout = 'tall'
     where id = '40000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a layout that does not exist is refused');
select throws_ok(
  $$ update core.user_app_prefs set laptop_layout = null
     where id = '40000000-0000-0000-0000-000000000001' $$,
  '23502', null, 'and so is none');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is_empty(
  $$ update core.user_app_prefs set laptop_layout = 'wide', shows_free_evenings = false
     where id = '40000000-0000-0000-0000-000000000001' returning 1 $$,
  'a member cannot change the other member''s view settings');
select throws_ok(
  $$ insert into core.user_app_prefs (household_id, user_id, app_slug, laptop_layout)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
             'macros', 'phone') $$,
  '42501', null, 'nor add them for the other member');
select results_eq(
  $$ select laptop_layout, shows_free_evenings from core.user_app_prefs
     where id = '40000000-0000-0000-0000-000000000001' $$,
  $$ values ('phone'::text, true) $$,
  'the first member''s settings are unchanged');

select * from finish();
rollback;
