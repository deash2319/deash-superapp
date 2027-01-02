begin;
select plan(40);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'lifter@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'partner@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'stranger@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333');

-- 64 of one letter stands in for a hash.
prepare accept_invite(text, text) as
  select count(*)::int from fitness.accept_friend_invite(
    repeat($1, 64), 'Ant', 'https://ant.example.com/api/friends', 'their-key', repeat($2, 64));

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- What I share
select lives_ok(
  $$insert into fitness.friend_sharing (household_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'I can keep what friends see');
select results_eq(
  $$select is_paused, shows_workouts, shows_calories, shows_protein, shows_carbs, shows_fat,
    shows_progress, time_zone from fitness.friend_sharing$$,
  $$values (false, false, false, false, false, false, false, 'Asia/Singapore')$$,
  'which starts with everything off');
select throws_ok(
  $$insert into fitness.friend_sharing (household_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  '23505', null, 'once per person');
select lives_ok($$update fitness.friend_sharing set is_deleted = true$$, 'it can be soft deleted');
select lives_ok(
  $$insert into fitness.friend_sharing (household_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'and made again after that');

-- Invites and links
select lives_ok(
  $$insert into fitness.friend_invites (household_id, code_hash, expires_at) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', repeat('a', 64), now() + interval '7 days'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', repeat('b', 64), now() - interval '1 second')$$,
  'I can make invites');
select throws_ok(
  $$insert into fitness.friend_invites (household_id, code_hash, expires_at) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'the code itself', now())$$,
  '23514', null, 'but only a hash can be kept');
select lives_ok(
  $$insert into fitness.friend_links (household_id, name, url, their_key, my_key_hash) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bee', 'https://bee.example.com', 'k', repeat('c', 64))$$,
  'I can add a friend whose invite I pasted');
select throws_ok(
  $$insert into fitness.friend_links (household_id, name, url, their_key, my_key_hash) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Cat', 'https://cat.example.com', 'k', repeat('c', 64))$$,
  '23505', null, 'one key opens one link');
select throws_ok(
  $$insert into fitness.friend_links (household_id, name, url) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Cat', 'https://cat.example.com')$$,
  '23514', null, 'a friend always has both keys');
select throws_ok($$execute accept_invite('a', 'd')$$, '42501', null,
  'a signed-in person cannot use an invite directly');
select throws_ok($$delete from fitness.friend_sharing$$, '42501', null, 'nobody can delete sharing');
select throws_ok($$delete from fitness.friend_invites$$, '42501', null, 'or an invite');
select throws_ok($$delete from fitness.friend_links$$, '42501', null, 'or a friend');

-- The other half of the household
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from fitness.friend_sharing), 0, 'a partner does not see what I share');
select is((select count(*)::int from fitness.friend_invites), 0, 'or my invites');
select is((select count(*)::int from fitness.friend_links), 0, 'or my friends and their keys');
update fitness.friend_links set name = 'Mine now';
update fitness.friend_sharing set shows_fat = true;
select throws_ok(
  $$insert into fitness.friend_links (household_id, owner_id, name, url, their_key, my_key_hash)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Dog',
      'https://dog.example.com', 'k', repeat('e', 64))$$,
  '42501', null, 'and cannot add a friend as me');
select throws_ok(
  $$insert into fitness.friend_invites (household_id, owner_id, code_hash, expires_at) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      repeat('f', 64), now() + interval '1 day')$$,
  '42501', null, 'or invite someone as me');
select lives_ok(
  $$insert into fitness.friend_sharing (household_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'but has switches of their own');

-- A stranger
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from fitness.friend_links), 0, 'a stranger sees no friends');
select throws_ok(
  $$insert into fitness.friend_sharing (household_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  '42501', null, 'and cannot write into this household');

-- Signed out
set local role anon;
select throws_ok($$select * from fitness.friend_links$$, '42501', null, 'signed out, nothing is read');
select throws_ok($$execute accept_invite('a', 'd')$$, '42501', null, 'and no invite is used');

-- The server, for a friend's app
set local role service_role;
select results_eq($$execute accept_invite('b', 'd')$$, $$values (0)$$, 'an expired invite gives nothing');
select results_eq($$execute accept_invite('9', 'd')$$, $$values (0)$$, 'nor does one nobody made');
select is((select count(*)::int from fitness.friend_links), 1, 'and no friend is added');
select throws_ok(
  $$select * from fitness.accept_friend_invite(repeat('a', 64), '', 'https://x.example.com', 'k', repeat('d', 64))$$,
  '23514', null, 'a friend that cannot be saved');
select is((select is_deleted from fitness.friend_invites where code_hash = repeat('a', 64)), false,
  'leaves the invite unused');
select results_eq($$execute accept_invite('a', 'd')$$, $$values (1)$$, 'a good invite works');
select results_eq(
  $$select owner_id, created_by, name, their_key from fitness.friend_links
    where my_key_hash = repeat('d', 64)$$,
  $$values ('11111111-1111-1111-1111-111111111111'::uuid, '11111111-1111-1111-1111-111111111111'::uuid,
    'Ant', 'their-key')$$,
  'and saves the friend for the person who made it');
select results_eq($$execute accept_invite('a', 'e')$$, $$values (0)$$, 'once');
select is((select count(*)::int from fitness.friend_invites where is_deleted), 1,
  'a used invite is soft deleted');

-- Removing
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from fitness.friend_links where name = 'Mine now'), 0,
  'nothing my partner tried changed my friends');
select is((select shows_fat from fitness.friend_sharing where not is_deleted), false, 'or what I share');
select throws_ok($$update fitness.friend_links set is_deleted = true where name = 'Ant'$$,
  '23514', null, 'a friend cannot be removed with their keys left behind');
select throws_ok($$update fitness.friend_links set my_key_hash = null where name = 'Ant'$$,
  '23514', null, 'or lose their keys and stay');
select lives_ok(
  $$update fitness.friend_links set is_deleted = true, deleted_at = now(),
    deleted_by = '11111111-1111-1111-1111-111111111111', their_key = null, my_key_hash = null
    where name = 'Ant'$$,
  'removing one wipes both keys');
select is((select count(*)::int from fitness.friend_links where my_key_hash = repeat('d', 64)), 0,
  'so their key opens nothing');
select results_eq($$select name from fitness.friend_links where not is_deleted$$, $$values ('Bee')$$,
  'and the other friend stays');

select * from finish();
rollback;
