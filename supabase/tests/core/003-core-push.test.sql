begin;
select plan(16);

-- Fixtures: two members of one household, and an outsider.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

-- The scheduler's helper stays quiet until Vault has the address and the secret.
select is(core.call_cron_route('/api/cron/aligner-reminders'), null::bigint,
  'calling a cron route without Vault secrets does nothing');
select throws_ok(
  $$ select core.call_cron_route('https://elsewhere.example/steal') $$,
  'P0001', null, 'only the app''s own cron routes can be called');

-- Member A turns on notifications on their phone.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select throws_ok(
  $$ select core.call_cron_route('/api/cron/aligner-reminders') $$,
  '42501', null, 'a member cannot call cron routes from SQL');
select lives_ok(
  $$ insert into core.push_subscriptions (id, household_id, app_slug, endpoint, p256dh, auth)
     values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
       'aligner', 'https://web.push.apple.com/a1', 'key-a', 'auth-a') $$,
  'a member can save their phone');
select is(
  (select owner_id from core.push_subscriptions where id = '30000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'the phone belongs to whoever saved it');
select throws_ok(
  $$ insert into core.push_subscriptions (household_id, owner_id, app_slug, endpoint, p256dh, auth)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b',
       'aligner', 'https://web.push.apple.com/b9', 'k', 'a') $$,
  '42501', null, 'a member cannot save a phone for the other member');
select throws_ok(
  $$ insert into core.push_subscriptions (household_id, app_slug, endpoint, p256dh, auth)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'http://insecure.example/a', 'k', 'a') $$,
  '23514', null, 'a push address is https');
select throws_ok(
  $$ insert into core.push_subscriptions (household_id, app_slug, endpoint, p256dh, auth)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'https://web.push.apple.com/a1', 'k', 'a') $$,
  '23505', null, 'one live row per phone address');
select throws_ok(
  $$ delete from core.push_subscriptions $$, '42501', null, 'a member cannot hard delete a phone');
select lives_ok(
  $$ update core.push_subscriptions set is_deleted = true, deleted_at = now(), deleted_by = auth.uid()
     where id = '30000000-0000-0000-0000-000000000001' $$,
  'a member can turn their phone off (soft delete)');
select is(
  (select count(*) from core.push_subscriptions where not is_deleted), 0::bigint,
  'a turned-off phone is left out of the default read');
select lives_ok(
  $$ insert into core.push_subscriptions (household_id, app_slug, endpoint, p256dh, auth)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'https://web.push.apple.com/a1', 'k2', 'a2') $$,
  'the same phone can be turned on again after a soft delete');

-- Member B shares the household but not A's phones.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is((select count(*) from core.push_subscriptions), 0::bigint,
  'the other member cannot see someone else''s phones');
select is_empty(
  $$ update core.push_subscriptions set owner_id = auth.uid() returning id $$,
  'the other member cannot take over someone else''s phone');

-- Outsider C
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';

select is((select count(*) from core.push_subscriptions), 0::bigint, 'an outsider sees no phones');
select throws_ok(
  $$ insert into core.push_subscriptions (household_id, app_slug, endpoint, p256dh, auth)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'https://web.push.apple.com/c1', 'k', 'a') $$,
  '42501', null, 'an outsider cannot save a phone in the household');

select * from finish();
rollback;
