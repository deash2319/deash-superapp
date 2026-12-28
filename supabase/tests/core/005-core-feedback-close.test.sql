begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

insert into core.feedback (id, household_id, app_slug, kind, body) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'aligner', 'bug', 'Compare shows blank boxes'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
   'macros', 'idea', 'Weekly protein total');

select lives_ok(
  $$ update core.feedback set status = 'done', done_at = now(), done_by = auth.uid(),
       close_remark = 'Fixed the photo box height'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a note can be closed as done with a remark');
select lives_ok(
  $$ update core.feedback set status = 'open', done_at = null, done_by = null
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a note can be opened again and keeps its remark');
select lives_ok(
  $$ update core.feedback set status = 'done', done_at = now(), close_remark = null
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a done note needs no remark');
select throws_ok(
  $$ update core.feedback set status = 'wont_do', done_at = now(), close_remark = null
     where id = '20000000-0000-0000-0000-000000000002' $$,
  '23514', null, 'won''t do needs a remark');
select lives_ok(
  $$ update core.feedback set status = 'wont_do', done_at = now(), done_by = auth.uid(),
       close_remark = 'Macros already shows it per day'
     where id = '20000000-0000-0000-0000-000000000002' $$,
  'a note can be closed as won''t do with a remark');
select throws_ok(
  $$ update core.feedback set done_at = null
     where id = '20000000-0000-0000-0000-000000000002' $$,
  '23514', null, 'a closed note says when it was closed');
select throws_ok(
  $$ update core.feedback set close_remark = '   '
     where id = '20000000-0000-0000-0000-000000000002' $$,
  '23514', null, 'a remark cannot be blank');
select throws_ok(
  $$ update core.feedback set status = 'parked'
     where id = '20000000-0000-0000-0000-000000000002' $$,
  '23514', null, 'a note is open, done or won''t do');

select * from finish();
rollback;
