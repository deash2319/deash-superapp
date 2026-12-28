begin;
select plan(18);

-- Fixtures: two members of one household, and an outsider.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');
insert into core.profiles (id, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'A'),
  ('00000000-0000-0000-0000-00000000000b', 'B');

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'core' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every core table has row level security');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'core' and c.relkind = 'r' and c.relname <> 'heartbeat'
       and not exists (select 1 from pg_attribute a
                       where a.attrelid = c.oid and a.attname = 'is_deleted') $$,
  'every core table except heartbeat can be soft deleted');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'core' and c.relkind = 'r'
       and has_table_privilege('authenticated', c.oid, 'DELETE') $$,
  'authenticated cannot delete from any core table');

-- Member A
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is((select count(*) from core.households), 1::bigint, 'a member sees the household');
select is((select count(*) from core.profiles), 2::bigint, 'a member sees both profiles');
select lives_ok(
  $$ insert into core.integrations (household_id, integration)
     values ('10000000-0000-0000-0000-000000000001', 'ai') $$,
  'a member can add household data');
select throws_ok(
  $$ delete from core.integrations $$, '42501', null, 'a member cannot hard delete');
select lives_ok(
  $$ update core.integrations set is_deleted = true, deleted_at = now(), deleted_by = auth.uid() $$,
  'a member can soft delete');
select lives_ok(
  $$ insert into core.integrations (household_id, integration)
     values ('10000000-0000-0000-0000-000000000001', 'ai') $$,
  'the same key can be created again after a soft delete');
select throws_ok(
  $$ insert into core.household_members (household_id, user_id)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'a member cannot add people to the household');
select throws_ok(
  $$ insert into core.user_app_prefs (household_id, user_id, app_slug)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'x') $$,
  '42501', null, 'a member cannot write the other member''s preferences');
select throws_ok(
  $$ select * from core.heartbeat $$, '42501', null, 'heartbeat is server only');

-- Outsider C
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';

select is((select count(*) from core.households), 0::bigint, 'an outsider sees no household');
select is((select count(*) from core.profiles), 0::bigint, 'an outsider sees no profiles');
select is((select count(*) from core.integrations), 0::bigint, 'an outsider sees no data');
select throws_ok(
  $$ insert into core.integrations (household_id, integration)
     values ('10000000-0000-0000-0000-000000000001', 'x') $$,
  '42501', null, 'an outsider cannot add data');
select is_empty(
  $$ update core.households set name = 'taken' returning 1 $$, 'an outsider cannot change data');

set local role anon;
select throws_ok($$ select * from core.households $$, '42501', null, 'signed-out users have no access');

select * from finish();
rollback;
