begin;
select plan(18);

-- Fixtures: the wearer and their partner share a household; the outsider does not.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'wearer@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into aligner.treatments
      (id, household_id, started_at, tray_started_at, source, source_ref)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      now() - interval '30 days', now() - interval '2 days', 'aligner-tracker', 'old-1')$$,
  'a member can start a treatment');
select throws_ok(
  $$insert into aligner.treatments (household_id, started_at, tray_started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now(), now())$$,
  '23505', null, 'a wearer has one live treatment');
select throws_ok(
  $$insert into aligner.treatments (household_id, wearer_id, started_at, tray_started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
      now(), now())$$,
  '42501', null, 'the wearer must be in the household');
-- The partner starts their own: a treatment can only be started by its wearer (003 checks that).
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok(
  $$insert into aligner.treatments
      (household_id, started_at, tray_started_at, current_tray, total_trays)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now(), now(), 5, 4)$$,
  '23514', null, 'the current tray cannot pass the total');
select throws_ok(
  $$insert into aligner.treatments
      (household_id, started_at, tray_started_at, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now(), now(), 'aligner-tracker', 'old-1')$$,
  '23505', null, 'an imported row is added only once');
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into aligner.out_breaks (id, household_id, treatment_id, started_at)
    values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '10 minutes')$$,
  'a member can take the aligners out');
select throws_ok(
  $$insert into aligner.out_breaks (household_id, treatment_id, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now())$$,
  '23505', null, 'the aligners are out only once at a time');
select throws_ok(
  $$insert into aligner.out_breaks (household_id, treatment_id, started_at, ended_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      now(), now() - interval '1 hour')$$,
  '23514', null, 'a break ends after it starts');
select lives_ok(
  $$update aligner.out_breaks set is_deleted = true, deleted_at = now()
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'a member can soft delete a break');
select lives_ok(
  $$insert into aligner.out_breaks (household_id, treatment_id, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now())$$,
  'a soft-deleted open break no longer counts as open');

select throws_ok(
  $$insert into aligner.photo_checkins (household_id, treatment_id, taken_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      current_date)$$,
  '23514', null, 'a check-in has at least one photo');
select lives_ok(
  $$insert into aligner.photo_checkins (household_id, treatment_id, taken_on, front_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      current_date, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/front.jpg')$$,
  'a member can add a photo check-in');

select throws_ok($$delete from aligner.treatments$$, '42501', null,
  'nobody can hard delete a treatment');
select throws_ok($$delete from aligner.out_breaks$$, '42501', null,
  'nobody can hard delete a break');
select throws_ok($$delete from aligner.photo_checkins$$, '42501', null,
  'nobody can hard delete a check-in');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select * from aligner.treatments$$, 'an outsider sees no treatments');
select is_empty($$select * from aligner.out_breaks$$, 'an outsider sees no breaks');
select is_empty($$select * from aligner.photo_checkins$$, 'an outsider sees no check-ins');

select * from finish();
rollback;
