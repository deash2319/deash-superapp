begin;
select plan(7);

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
     values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'money') $$,
  'a row needs no colours');
select results_eq(
  $$ select accents from core.user_app_prefs where id = '40000000-0000-0000-0000-000000000001' $$,
  $$ values ('{}'::jsonb) $$,
  'it starts with the app''s own');
select lives_ok(
  $$ update core.user_app_prefs set accents = '{"mine": "green"}'
     where id = '40000000-0000-0000-0000-000000000001' $$,
  'a member can save their own');
select throws_ok(
  $$ update core.user_app_prefs set accents = '["green"]'
     where id = '40000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a list is refused');
select throws_ok(
  $$ update core.user_app_prefs
     set accents = (select jsonb_object_agg('part' || n, md5(n::text)) from generate_series(1, 200) n)
     where id = '40000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'and so is far more than an app has parts');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is_empty(
  $$ update core.user_app_prefs set accents = '{}'
     where id = '40000000-0000-0000-0000-000000000001' returning 1 $$,
  'a member cannot change the other member''s colours');
select results_eq(
  $$ select accents from core.user_app_prefs where id = '40000000-0000-0000-0000-000000000001' $$,
  $$ values ('{"mine": "green"}'::jsonb) $$,
  'the first member''s colours are unchanged');

select * from finish();
rollback;
