begin;
select plan(9);

-- Fixtures: the wearer has two check-ins; their partner shares the household and only views;
-- an outsider has a household of their own. Added as the owner, so no policy is involved yet.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'wearer@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '22222222-2222-2222-2222-222222222222');
insert into aligner.treatments
  (id, household_id, wearer_id, created_by, started_at, tray_started_at)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
  '2026-12-07 09:00+00', '2026-12-07 09:00+00');
insert into aligner.photo_checkins (id, household_id, treatment_id, taken_on, front_path) values
  ('c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '2026-12-08', 'a/f.jpg'),
  ('c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2c2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '2026-12-14', 'b/f.jpg');

-- The view-only partner can make a comparison, unlike every other aligner row.
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select lives_ok(
  $$insert into aligner.photo_comparisons
      (id, household_id, treatment_id, earlier_checkin_id, later_checkin_id, reading)
    values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1',
      'c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2c2', '{"summary":"Straighter."}')$$,
  'the view-only partner can save a comparison');
select throws_ok(
  $$insert into aligner.photo_comparisons
      (household_id, treatment_id, earlier_checkin_id, later_checkin_id, reading)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2c2', '{}')$$,
  '23505', null, 'only one comparison of a pair stands at a time');
select throws_ok($$delete from aligner.photo_comparisons$$, '42501', null,
  'nobody can hard delete a comparison');

-- "Run again" marks the old one deleted, then a new one can be saved.
select isnt_empty(
  $$update aligner.photo_comparisons set is_deleted = true, deleted_at = now() returning 1$$,
  'a member can soft delete a comparison');
select lives_ok(
  $$insert into aligner.photo_comparisons
      (household_id, treatment_id, earlier_checkin_id, later_checkin_id, reading)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2c2', '{}')$$,
  'a new comparison replaces a deleted one');

-- The wearer sees both rows, the deleted one only marked.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select results_eq(
  $$select count(*)::int, count(*) filter (where is_deleted)::int from aligner.photo_comparisons$$,
  $$values (2, 1)$$,
  'the wearer sees the comparisons, the replaced one kept and marked');

-- Someone outside the household sees nothing and cannot point at these check-ins.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select * from aligner.photo_comparisons$$, 'an outsider sees no comparisons');
select throws_ok(
  $$insert into aligner.photo_comparisons
      (household_id, treatment_id, earlier_checkin_id, later_checkin_id, reading)
    values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2c2', '{}')$$,
  '42501', null, 'an outsider cannot save a comparison of another household''s check-ins');
select is_empty(
  $$update aligner.photo_comparisons set reading = '{}' returning 1$$,
  'an outsider cannot change a comparison');

select * from finish();
rollback;
