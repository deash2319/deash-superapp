begin;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
insert into core.households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Home'),
  ('10000000-0000-0000-0000-000000000002', 'Other');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.feedback (id, household_id, app_slug, kind, body, photo_path) values
       ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
        'macros', 'bug', 'Portion chips overlap', '20000000-0000-0000-0000-000000000001.jpg') $$,
  'a note can carry a photo path');
select throws_ok(
  $$ update core.feedback set photo_path = '../10000000-0000-0000-0000-000000000002/x.jpg'
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a photo path cannot point into another folder');

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('feedback-photos', '10000000-0000-0000-0000-000000000001/a.jpg') $$,
  'a member can upload into their household''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('feedback-photos', '10000000-0000-0000-0000-000000000002/a.jpg') $$,
  '42501', null, 'nobody can upload into another household''s folder');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'feedback-photos'),
  1, 'a member sees their household''s photos');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'feedback-photos'),
  0, 'another household sees none of them');

select * from finish();
rollback;
