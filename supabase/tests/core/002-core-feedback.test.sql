begin;
select plan(15);

-- Fixtures: two members of one household, and an outsider.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

-- Member A writes a note from a mini-app's Settings.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.feedback (id, household_id, app_slug, screen, kind, body)
     values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
       'aligner', '/aligner/photos', 'bug', 'Compare loses the second photo') $$,
  'a member can add a note');
select lives_ok(
  $$ insert into core.feedback (household_id, app_slug, kind, body)
     values ('10000000-0000-0000-0000-000000000001', 'shell', 'idea', 'Dark mode toggle') $$,
  'a note can be about the whole app');
select is(
  (select created_by from core.feedback where id = '20000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'the writer is recorded');
select throws_ok(
  $$ insert into core.feedback (household_id, app_slug, kind, body, created_by)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'idea', 'x',
       '00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'a member cannot write a note as the other member');
select throws_ok(
  $$ insert into core.feedback (household_id, app_slug, kind, body)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'question', 'x') $$,
  '23514', null, 'a note is an idea or a bug');
select throws_ok(
  $$ insert into core.feedback (household_id, app_slug, kind, body)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'idea', '   ') $$,
  '23514', null, 'a note cannot be blank');
select throws_ok(
  $$ insert into core.feedback (household_id, app_slug, screen, kind, body)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'photos', 'idea', 'x') $$,
  '23514', null, 'a screen is a path');
select throws_ok(
  $$ update core.feedback set status = 'done'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a done note says when it was done');

-- Member B reads it on the hub and marks it done.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is((select count(*) from core.feedback), 2::bigint, 'the other member sees every note');
select lives_ok(
  $$ update core.feedback set status = 'done', done_at = now(), done_by = auth.uid()
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a member can mark a note done');
select throws_ok(
  $$ delete from core.feedback $$, '42501', null, 'a member cannot hard delete a note');
select lives_ok(
  $$ update core.feedback set is_deleted = true, deleted_at = now(), deleted_by = auth.uid()
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a member can soft delete a note');
select is(
  (select count(*) from core.feedback where not is_deleted), 1::bigint,
  'a soft-deleted note is left out of the default read');

-- Outsider C
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';

select is((select count(*) from core.feedback), 0::bigint, 'an outsider sees no notes');
select throws_ok(
  $$ insert into core.feedback (household_id, app_slug, kind, body)
     values ('10000000-0000-0000-0000-000000000001', 'aligner', 'idea', 'x') $$,
  '42501', null, 'an outsider cannot add a note');

select * from finish();
rollback;
