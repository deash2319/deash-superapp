begin;
select plan(17);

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
  $$ insert into core.hub_prefs (id, household_id, laptop_style)
     values ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'glass') $$,
  'a member can set up their hub');
select results_eq(
  $$ select laptop_style, phone_style, laptop_widgets, phone_widgets, backdrop, effect
     from core.hub_prefs $$,
  $$ values ('glass'::text, 'classic'::text, null::jsonb, null::jsonb, 'valley'::text, 'match'::text) $$,
  'what was not chosen stays at the original page');
select throws_ok(
  $$ insert into core.hub_prefs (household_id) values ('10000000-0000-0000-0000-000000000001') $$,
  '23505', null, 'one live row per person');
select throws_ok(
  $$ update core.hub_prefs set phone_style = 'neon' $$, '23514', null, 'only known styles');
select throws_ok(
  $$ update core.hub_prefs set laptop_widgets = '{"id":"hub.ask"}' $$, '23514', null,
  'widgets are a list');
select throws_ok(
  $$ update core.hub_prefs set backdrop = 'https://x.test/a.png' $$, '23514', null,
  'a backdrop is a name, never an address');
select lives_ok(
  $$ update core.hub_prefs set phone_widgets = '[{"id":"hub.ask","size":"full"}]' $$,
  'the phone gets its own widgets');
select is((select laptop_widgets from core.hub_prefs), null, 'and the laptop''s stay as they were');
select throws_ok(
  $$ insert into core.hub_prefs (household_id, user_id)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'nobody sets up the other person''s hub');
select throws_ok(
  $$ insert into core.hub_prefs (household_id) values ('10000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'nor one in a household they are not in');
select throws_ok(
  $$ update core.hub_prefs set user_id = '00000000-0000-0000-0000-00000000000b' $$,
  '42501', null, 'a row cannot be handed to the other person');
select throws_ok($$ delete from core.hub_prefs $$, '42501', null, 'never hard deleted');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from core.hub_prefs), 0, 'the other member does not see it');
select is_empty(
  $$ update core.hub_prefs set laptop_style = 'classic' returning 1 $$, 'and cannot change it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from core.hub_prefs), 0, 'an outsider sees nothing');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update core.hub_prefs set is_deleted = true, deleted_at = now(), deleted_by = auth.uid();
select is(
  (select count(*)::int from core.hub_prefs where not is_deleted), 0,
  'a soft-deleted row is gone from the default read');
select lives_ok(
  $$ insert into core.hub_prefs (household_id) values ('10000000-0000-0000-0000-000000000001') $$,
  'and a new one can be made after it');

select * from finish();
rollback;
