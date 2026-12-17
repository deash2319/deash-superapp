begin;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

insert into core.feedback (id, household_id, app_slug, kind, body, status, done_at, done_by, close_remark)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'fitness', 'bug', 'Rest end does not buzz', 'done', now(),
   '00000000-0000-0000-0000-00000000000a', 'Push at rest end');

select throws_ok(
  $$ update core.feedback set status = 'follow_up', done_at = null, done_by = null
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a follow-up needs to say what is still wrong');
select lives_ok(
  $$ update core.feedback
     set status = 'follow_up', done_at = null, done_by = null,
         follow_up_note = 'Still silent on iPhone'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a done note can come back as a follow-up');
select is(
  (select close_remark from core.feedback where id = '20000000-0000-0000-0000-000000000001'),
  'Push at rest end', 'the follow-up keeps what was tried before');
select throws_ok(
  $$ update core.feedback set done_at = now()
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a follow-up has no close time');
select throws_ok(
  $$ update core.feedback set follow_up_note = '   '
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a blank follow-up note is refused');
select lives_ok(
  $$ update core.feedback set status = 'done', done_at = now(), done_by = auth.uid(),
       close_remark = 'Rest banner now says when alerts are off'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a follow-up can be closed as done again, keeping its follow-up note');

select * from finish();
rollback;
