begin;
select plan(13);

-- Fixtures: the wearer started on 7 Dec and moved to tray 2 on 14 Dec; their partner shares the
-- household; an outsider does not. Added as the owner, so no policy is involved yet.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'wearer@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');
insert into aligner.treatments
  (id, household_id, wearer_id, created_by, started_at, tray_started_at, current_tray)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
  '2026-12-07 09:00+00', '2026-12-14 04:40+00', 2);

-- The backfill records tray 1 from the start and tray 2 from when it started, once.
select aligner.backfill_tray_changes();
select aligner.backfill_tray_changes();
select results_eq(
  $$select tray, started_at from aligner.tray_changes order by started_at$$,
  $$values (1, '2026-12-07 09:00+00'::timestamptz), (2, '2026-12-14 04:40+00'::timestamptz)$$,
  'the backfill adds tray 1 at the start and the tray in use when it started, only once');
select results_eq(
  $$select distinct source, created_by from aligner.tray_changes$$,
  $$values ('backfill', '11111111-1111-1111-1111-111111111111'::uuid)$$,
  'backfilled rows are marked and belong to the wearer');

-- The wearer records their own changes.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok(
  $$insert into aligner.tray_changes (id, household_id, treatment_id, tray, started_at)
    values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 3, now())$$,
  'the wearer can record a tray change');
select throws_ok(
  $$insert into aligner.tray_changes (household_id, treatment_id, tray, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 0, now())$$,
  '23514', null, 'a tray number starts at 1');
select throws_ok($$delete from aligner.tray_changes$$, '42501', null,
  'nobody can hard delete a tray change');

-- The partner can read the changes but not add or change any.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select results_eq($$select count(*)::int from aligner.tray_changes$$, array[3],
  'the partner sees the wearer''s tray changes');
select throws_ok(
  $$insert into aligner.tray_changes (household_id, treatment_id, tray, started_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 4, now())$$,
  '42501', null, 'the partner cannot record a change for the wearer');
select is_empty(
  $$update aligner.tray_changes set tray = 9 returning 1$$,
  'the partner cannot change a tray change');
select is_empty(
  $$update aligner.tray_changes set is_deleted = true, deleted_at = now() returning 1$$,
  'the partner cannot delete a tray change');
select throws_ok($$select aligner.backfill_tray_changes()$$, '42501', null,
  'members cannot run the backfill');

-- The wearer can soft delete their own.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select isnt_empty(
  $$update aligner.tray_changes set is_deleted = true, deleted_at = now()
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc' returning 1$$,
  'the wearer can soft delete their tray change');
select results_eq(
  $$select count(*)::int from aligner.tray_changes where is_deleted$$, array[1],
  'a soft deleted change is kept, only marked');

-- Someone outside the household sees nothing.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select * from aligner.tray_changes$$, 'an outsider sees no tray changes');

select * from finish();
rollback;
