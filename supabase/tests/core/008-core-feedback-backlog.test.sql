begin;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

insert into core.feedback (id, household_id, app_slug, kind, body) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'aligner', 'idea', 'AI compare shows millimetres');

select lives_ok(
  $$ update core.feedback set status = 'backlog'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'an open note can be moved to the backlog');
select throws_ok(
  $$ update core.feedback set done_at = now()
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a backlog note has no close time');
select lives_ok(
  $$ update core.feedback set status = 'open'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a backlog note can be opened again');
select lives_ok(
  $$ update core.feedback set status = 'backlog'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'and parked once more');
select lives_ok(
  $$ update core.feedback set status = 'done', done_at = now(), done_by = auth.uid()
     where id = '20000000-0000-0000-0000-000000000001' $$,
  'a backlog note can be closed as done');
select throws_ok(
  $$ update core.feedback set status = 'backlog'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a closed note cannot be parked while it keeps its close time');

select * from finish();
rollback;
