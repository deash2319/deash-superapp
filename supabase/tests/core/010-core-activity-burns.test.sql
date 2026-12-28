begin;
select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'lifter@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Other');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '22222222-2222-2222-2222-222222222222');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into core.activity_burns (id, household_id, app_slug, burned_at, kcal)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'fitness', now(), 320)$$,
  'a lifter can record calories burnt');
select lives_ok(
  $$insert into core.activity_burns (id, household_id, app_slug, burned_at, kcal)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'fitness', now(), 350)
    on conflict (id) do update set kcal = excluded.kcal$$,
  'writing the same workout again replaces it');
select throws_ok(
  $$insert into core.activity_burns (id, household_id, person_id, app_slug, burned_at, kcal)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '33333333-3333-3333-3333-333333333333', 'fitness', now(), 100)$$,
  '42501', null, 'nobody records burns for the other person');
select throws_ok(
  $$update core.activity_burns set kcal = 6000$$, '23514', null, 'kcal stays in range');
select throws_ok($$delete from core.activity_burns$$, '42501', null, 'burns are never hard deleted');

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select kcal from core.activity_burns), 350, 'the partner can read the household''s burns');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from core.activity_burns), 0, 'another household sees none');

select * from finish();
rollback;
