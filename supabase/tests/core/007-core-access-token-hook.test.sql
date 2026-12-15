begin;
select plan(5);

-- Fixtures: two members of one household, and an outsider (as in 004).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

select is(
  core.custom_access_token_hook(jsonb_build_object(
    'user_id', '00000000-0000-0000-0000-00000000000a',
    'claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aud":"authenticated","exp":1}'::jsonb
  )) -> 'claims' ->> 'household_id',
  '10000000-0000-0000-0000-000000000001',
  'a member gets their household');

select is(
  (core.custom_access_token_hook(jsonb_build_object(
    'user_id', '00000000-0000-0000-0000-00000000000a',
    'claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aud":"authenticated","exp":1}'::jsonb
  )) -> 'claims') - 'household_id'::text,
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aud":"authenticated","exp":1}'::jsonb,
  'the other claims stay as they were');

select ok(
  not (core.custom_access_token_hook(jsonb_build_object(
    'user_id', '00000000-0000-0000-0000-00000000000c',
    'claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}'::jsonb
  )) -> 'claims' ? 'household_id'),
  'someone with no household gets no claim');

update core.household_members set is_deleted = true, deleted_at = now()
where user_id = '00000000-0000-0000-0000-00000000000a';

select ok(
  not (core.custom_access_token_hook(jsonb_build_object(
    'user_id', '00000000-0000-0000-0000-00000000000a',
    'claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}'::jsonb
  )) -> 'claims' ? 'household_id'),
  'a removed membership gives no claim');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select throws_ok(
  $$ select core.custom_access_token_hook('{}'::jsonb) $$,
  '42501', null, 'signed-in users cannot call the hook');

select * from finish();
rollback;
