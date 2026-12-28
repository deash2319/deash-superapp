begin;
select plan(19);

-- Fixtures: two members of one household, and an outsider.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

-- Member A asks a question and gets an answer.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into core.assistant_sessions (id, household_id, title, time_zone)
     values ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
             'Which tray am I on?', 'Asia/Singapore') $$,
  'a member can start a chat');
select lives_ok(
  $$ insert into core.assistant_messages (id, household_id, session_id, position, role, body)
     values ('51000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
             '50000000-0000-0000-0000-000000000001', 1, 'user', 'Which tray am I on?') $$,
  'a member can save a question in their chat');
select lives_ok(
  $$ insert into core.assistant_messages
       (id, household_id, session_id, position, role, body, reply_to_id, looked)
     values ('51000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
             '50000000-0000-0000-0000-000000000001', 2, 'assistant', 'Tray 5.',
             '51000000-0000-0000-0000-000000000001',
             '[{"id":"aligner.today","label":"Aligner Tracker: today"}]') $$,
  'a member can save the answer to that question');
select is(
  (select message_count from core.assistant_sessions
   where id = '50000000-0000-0000-0000-000000000001'),
  2, 'each saved message adds to the chat''s count');
select throws_ok(
  $$ insert into core.assistant_messages (household_id, session_id, position, role, body)
     values ('10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
             2, 'user', 'Again?') $$,
  '23505', null, 'two messages cannot take the same place in a chat');
select throws_ok(
  $$ insert into core.assistant_messages (household_id, session_id, position, role, body)
     values ('10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
             3, 'assistant', 'An answer to nothing') $$,
  '23514', null, 'an answer must name the question it answers');
select lives_ok(
  $$ insert into core.assistant_runs
       (household_id, session_id, question_id, answer_id, status, prompt_version,
        planned_reads, used_reads, total_ms)
     values ('10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
             '51000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000002',
             'answered', '2026-12-14', '{aligner.today}', '{aligner.today}', 1200) $$,
  'a member can record how the answer went');
select throws_ok(
  $$ insert into core.assistant_runs
       (household_id, session_id, question_id, status, prompt_version, total_ms)
     values ('10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
             '51000000-0000-0000-0000-000000000001', 'failed', '2026-12-14', 300) $$,
  '23514', null, 'a failed run must say which step failed');
select throws_ok(
  $$ delete from core.assistant_sessions $$, '42501', null, 'a chat cannot be hard deleted');

-- Member B shares the household but sees none of A's chats.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is((select count(*) from core.assistant_sessions), 0::bigint,
  'the other member cannot see the chat');
select is((select count(*) from core.assistant_messages), 0::bigint,
  'the other member cannot see its messages');
select is((select count(*) from core.assistant_runs), 0::bigint,
  'the other member cannot see its runs');
select is_empty(
  $$ update core.assistant_sessions set title = 'Mine now'
     where id = '50000000-0000-0000-0000-000000000001' returning 1 $$,
  'the other member cannot rename or delete the chat');
select throws_ok(
  $$ insert into core.assistant_messages (household_id, session_id, position, role, body)
     values ('10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
             9, 'user', 'Slipped in') $$,
  '23503', null, 'the other member cannot add a message to the chat');
select throws_ok(
  $$ insert into core.assistant_sessions (household_id, owner_id, title, time_zone)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
             'Pretend', 'Asia/Singapore') $$,
  '42501', null, 'a member cannot start a chat in the other member''s name');

-- Outsider C cannot start a chat in the household.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';

select throws_ok(
  $$ insert into core.assistant_sessions (household_id, title, time_zone)
     values ('10000000-0000-0000-0000-000000000001', 'Hello', 'Asia/Singapore') $$,
  '42501', null, 'an outsider cannot start a chat in the household');

-- A deletes the chat: it is only marked deleted, and stays with its owner.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ update core.assistant_sessions
     set is_deleted = true, deleted_at = now(), deleted_by = '00000000-0000-0000-0000-00000000000a'
     where id = '50000000-0000-0000-0000-000000000001' $$,
  'the owner can soft delete their chat');
select is(
  (select is_deleted from core.assistant_sessions
   where id = '50000000-0000-0000-0000-000000000001'),
  true, 'the deleted chat is still there, marked deleted');
select is(
  (select count(*) from core.assistant_messages
   where session_id = '50000000-0000-0000-0000-000000000001'),
  2::bigint, 'its messages are kept');

select * from finish();
rollback;
