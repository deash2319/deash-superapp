begin;
select plan(27);

-- Fixtures: one household with two groups and a settings row.
insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into wedding.settings (household_id, wedding_date, reply_by) values
  ('10000000-0000-0000-0000-000000000001', '2027-11-27', current_date + 30);
insert into wedding.invites (id, household_id, name) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'Tan family'),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', 'Lee');
insert into wedding.guests
  (id, household_id, invite_id, name, code, position, attends_church, attends_dinner) values
  ('30000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000a', 'Julian', 'Tan1234', 0, true, true),
  ('30000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000a', 'Mei', 'Tan5678', 1, true, false),
  ('30000000-0000-0000-0000-0000000000a3', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000a', 'Baby', 'Tan9999', 2, false, false),
  ('30000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000b', 'Kit', 'Lee0001', 0, true, false);
insert into wedding.guest_placeholders (household_id, guest_id, key, value) values
  ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000a1', 'greeting', 'Hi Julian!');
insert into wedding.page_sections (household_id, key, status, live_from) values
  ('10000000-0000-0000-0000-000000000001', 'rsvp', 'live', now()),
  ('10000000-0000-0000-0000-000000000001', 'dietary', 'coming_soon', null),
  ('10000000-0000-0000-0000-000000000001', 'wishes', 'hidden', null);
insert into wedding.songs (id, household_id, guest_id, title) values
  ('40000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-0000000000b1', 'Kit song');

-- What anon may touch.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'wedding' and c.relkind = 'r'
       and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('anon', c.oid, 'INSERT')
         or has_table_privilege('anon', c.oid, 'UPDATE')) $$,
  'anon has no grant on any wedding table');
select ok(not has_function_privilege('anon', 'wedding_public._me(text)', 'EXECUTE'),
  'anon cannot run the internal token helper');
select ok(not has_function_privilege('authenticated', 'wedding_public.page(text)', 'EXECUTE'),
  'only anon runs the guest functions');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is(wedding_public.open_session('Nope1234', 'client-1'), null, 'open_session with a wrong code returns null');
create temp table tokens (who text primary key, token text) on commit drop;
grant all on tokens to anon;
insert into tokens values ('julian', wedding_public.open_session(' TAN1234 ', 'client-1'));
select isnt((select token from tokens where who = 'julian'), null, 'open_session trims and ignores case');
select is(
  wedding_public.page((select token from tokens where who = 'julian')) -> 'me' ->> 'lastVisitAt', null,
  'the token opens the page, and a first visit has no last visit');

-- Rate limit: client-2 tries ten wrong codes, then the eleventh is refused.
select wedding_public.open_session('Wrong' || n, 'client-2') from generate_series(1, 10) n;
select throws_ok($$ select wedding_public.open_session('Wrong11', 'client-2') $$,
  'P0001', 'rate-limited', 'open_session raises rate-limited on the 11th failure in 15 minutes');
select throws_ok($$ select wedding_public.open_session('Tan1234', 'client-2') $$,
  'P0001', 'rate-limited', 'a right code is refused too while limited');
select isnt(wedding_public.open_session('Lee0001', 'client-3'), null, 'another client is not blocked');

-- Anyone holding the publishable key can call open_session with made-up client hashes, so there
-- is also a cap on wrong codes from everyone together.
reset role;
insert into wedding.code_attempts (client_hash, ok)
  select 'spread-' || n, false from generate_series(1, 200) n;
set local role anon;
select throws_ok($$ select wedding_public.open_session('Guess0001', 'fresh-client') $$,
  'P0001', 'rate-limited', 'open_session is refused for everyone after too many wrong codes overall');
reset role;
delete from wedding.code_attempts where client_hash like 'spread-%';
set local role anon;

-- The page.
create temp table pages (who text primary key, page jsonb) on commit drop;
grant all on pages to anon;
insert into pages values ('julian', wedding_public.page((select token from tokens where who = 'julian')));
select is((select page -> 'me' ->> 'greeting' from pages), 'Hi Julian!', 'page has my greeting');
select is((select jsonb_array_length(page -> 'group') from pages), 3, 'page lists my group');
select ok((select page::text not like '%30000000-0000-0000-0000-0000000000b1%'
             and page::text not like '%Kit song%' from pages),
  'page shows only my group');
select ok((select not (page -> 'group' -> 0 ? 'dietary') from pages),
  'page hides dietary when its section is coming_soon');
select ok((select not exists (select 1 from jsonb_array_elements(page -> 'sections') s
                              where s ->> 'key' = 'wishes') from pages),
  'page leaves out hidden sections');
select isnt((select page -> 'me' ->> 'lastVisitAt' from pages), null, 'a second visit knows the last visit');

-- Answers.
select throws_ok(
  $$ select wedding_public.save_rsvp((select token from tokens where who = 'julian'),
       '30000000-0000-0000-0000-0000000000b1', 'yes', null) $$,
  'P0001', 'not-in-group', 'save_rsvp for a guest in another group raises not-in-group');
select throws_ok(
  $$ select wedding_public.save_rsvp((select token from tokens where who = 'julian'),
       '30000000-0000-0000-0000-0000000000a3', 'yes', null) $$,
  'P0001', 'not-invited', 'save_rsvp for a guest invited to neither event raises not-invited');
select lives_ok(
  $$ select wedding_public.save_rsvp((select token from tokens where who = 'julian'),
       '30000000-0000-0000-0000-0000000000a2', 'maybe', '2027-06-15') $$,
  'save_rsvp answers for someone else in my group');
select lives_ok(
  $$ select wedding_public.save_rsvp((select token from tokens where who = 'julian'),
       '30000000-0000-0000-0000-0000000000a1', 'yes', '2027-06-01') $$,
  'save_rsvp yes with a date is accepted');
select is(wedding_public.page((select token from tokens where who = 'julian')) -> 'group' -> 0 ->> 'checkBackOn',
  null, 'yes with check_back_on stores null');
select is(wedding_public.page((select token from tokens where who = 'julian')) -> 'group' -> 1 ->> 'checkBackOn',
  '2027-06-01', 'maybe stores the first of the month');

-- Songs.
select throws_ok(
  $$ select wedding_public.remove_song((select token from tokens where who = 'julian'),
       '40000000-0000-0000-0000-0000000000b1') $$,
  'P0001', 'not-yours', 'remove_song of someone else''s song raises not-yours');

reset role;
select wedding_public.save_rsvp((select token from tokens where who = 'julian'),
  '30000000-0000-0000-0000-0000000000a2', 'no', null);
select is(
  (select count(*) from wedding.rsvp_answers where guest_id = '30000000-0000-0000-0000-0000000000a2'
     and answered_by = '30000000-0000-0000-0000-0000000000a1'),
  2::bigint, 'save_rsvp twice keeps both in history, latest on guest (history)');
select is((select rsvp from wedding.guests where id = '30000000-0000-0000-0000-0000000000a2'), 'no',
  'save_rsvp twice keeps both in history, latest on guest (guest)');

update wedding.settings set reply_by = current_date - 1;
select throws_ok(
  $$ select wedding_public.save_rsvp((select token from tokens where who = 'julian'),
       '30000000-0000-0000-0000-0000000000a1', 'no', null) $$,
  'P0001', 'rsvp-closed', 'save_rsvp after reply-by date raises rsvp-closed');

update wedding.guests set is_deleted = true, deleted_at = now()
  where id = '30000000-0000-0000-0000-0000000000a1';
select is(wedding_public.page((select token from tokens where who = 'julian')), null,
  'page returns null for a deleted guest');

select * from finish();
rollback;
