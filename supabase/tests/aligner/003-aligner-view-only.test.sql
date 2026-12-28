begin;
select plan(17);

-- Row-level security makes a refused change match no rows rather than fail, so those
-- checks look for an empty result.

-- Fixtures: the wearer has a treatment with a break and a photo check-in; their partner shares
-- the household and has no treatment. Added as the owner, so no policy is involved yet.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'wearer@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');
insert into aligner.treatments
  (id, household_id, wearer_id, created_by, started_at, tray_started_at, current_tray)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
  now() - interval '30 days', now() - interval '2 days', 5);
insert into aligner.out_breaks (id, household_id, treatment_id, created_by, started_at, ended_at)
values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111',
  now() - interval '2 hours', now() - interval '1 hour');
insert into aligner.photo_checkins
  (id, household_id, treatment_id, created_by, taken_on, front_path)
values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', current_date,
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/x/front.jpg');

-- The partner can see everything of the wearer's ...
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select isnt_empty($$select 1 from aligner.treatments$$, 'the partner sees the treatment');
select isnt_empty($$select 1 from aligner.out_breaks$$, 'the partner sees the breaks');
select isnt_empty($$select 1 from aligner.photo_checkins$$, 'the partner sees the check-ins');

-- ... but can change none of it.
select throws_ok(
  $$insert into aligner.treatments (household_id, wearer_id, started_at, tray_started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      now(), now())$$,
  '42501', null, 'the partner cannot start a treatment for the wearer');
select is_empty(
  $$update aligner.treatments set current_tray = 6 returning 1$$,
  'the partner cannot change the treatment');
select is_empty(
  $$update aligner.treatments set is_deleted = true, deleted_at = now() returning 1$$,
  'the partner cannot delete the treatment');
select throws_ok(
  $$insert into aligner.out_breaks (household_id, treatment_id, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now())$$,
  '42501', null, 'the partner cannot take the aligners out for the wearer');
select is_empty(
  $$update aligner.out_breaks set is_deleted = true, deleted_at = now() returning 1$$,
  'the partner cannot delete a break');
select throws_ok(
  $$insert into aligner.photo_checkins (household_id, treatment_id, taken_on, front_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      current_date, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/y/front.jpg')$$,
  '42501', null, 'the partner cannot add a photo check-in');
select is_empty(
  $$update aligner.photo_checkins set note = 'changed' returning 1$$,
  'the partner cannot change or delete a check-in');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('aligner-photos',
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/y/front.jpg')$$,
  '42501', null, 'the partner cannot upload photos into the wearer''s treatment');

-- The partner can still start their own.
select lives_ok(
  $$insert into aligner.treatments
      (id, household_id, started_at, tray_started_at)
    values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      now(), now())$$,
  'the partner can start a treatment of their own');

-- The wearer can still change everything of their own.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select results_eq(
  $$select current_tray from aligner.treatments
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  array[5], 'the partner''s attempts left the treatment as it was');
select isnt_empty(
  $$update aligner.treatments set current_tray = 6
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' returning 1$$,
  'the wearer can change their treatment');
select isnt_empty(
  $$update aligner.out_breaks set is_deleted = true, deleted_at = now() returning 1$$,
  'the wearer can delete their break');
select lives_ok(
  $$insert into aligner.photo_checkins (household_id, treatment_id, taken_on, front_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      current_date, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/z/front.jpg')$$,
  'the wearer can add a photo check-in');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('aligner-photos',
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/z/front.jpg')$$,
  'the wearer can upload photos into their treatment');

select * from finish();
rollback;
