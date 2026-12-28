begin;
select plan(20);

insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into wedding.settings (household_id, wedding_date, reply_by) values
  ('10000000-0000-0000-0000-000000000001', '2027-11-27', current_date + 90);
insert into wedding.invites (id, household_id, name) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'Tan family');
insert into wedding.tables (id, household_id, name, seats) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Table 1', 10);
insert into wedding.guests
  (id, household_id, invite_id, name, code, position, attends_church, attends_dinner,
   dinner_undecided, table_id, seated_at) values
  ('30000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000a', 'Both', 'Both1', 0, true, true, false,
   '50000000-0000-0000-0000-000000000001', now()),
  ('30000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000a', 'Church', 'Church1', 1, true, false, false, null, null),
  ('30000000-0000-0000-0000-0000000000a3', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-00000000000a', 'Held', 'Held1', 2, true, false, true, null, null);
insert into wedding.page_sections (household_id, key, status, live_from) values
  ('10000000-0000-0000-0000-000000000001', 'songs', 'live', now());

create temp table t (who text primary key, token text) on commit drop;
grant all on t to anon;
set local role anon;
select is(wedding_public.open_session('Held1', 'c1'), null, 'a held person''s code opens nothing');
insert into t values ('both', wedding_public.open_session('Both1', 'c1')),
                     ('church', wedding_public.open_session('Church1', 'c1'));

select lives_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'church', 'maybe', current_date + 400) $$,
  'a church maybe can check back after the reply-by date');
select throws_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'dinner', 'maybe', current_date + 400) $$,
  'P0001', 'invalid-input', 'a dinner maybe can''t check back after the reply-by date');
select lives_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'dinner', 'maybe', current_date + 45) $$,
  'a dinner maybe can check back before it');
select lives_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'dinner', 'no', null) $$, 'dinner no is saved');
select throws_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a2', 'dinner', 'yes', null) $$,
  'P0001', 'not-invited', 'nobody can accept dinner for someone at church only');
select throws_ok($$ select wedding_public.save_rsvp((select token from t where who = 'church'),
  '30000000-0000-0000-0000-0000000000a1', 'dinner', 'yes', null) $$,
  'P0001', 'not-invited', 'someone at church only can''t answer dinner for others');
select throws_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a3', 'church', 'yes', null) $$,
  'P0001', 'not-in-group', 'nobody can answer for a held person');
select throws_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'party', 'yes', null) $$,
  'P0001', 'invalid-input', 'an unknown event is refused');

create temp table p (who text primary key, page jsonb) on commit drop;
insert into p select who, wedding_public.page(token) from t;
select is((select jsonb_array_length(page -> 'group') from p where who = 'both'), 2,
  'a held person is not shown to their group');
select is((select page -> 'group' -> 0 ->> 'churchRsvp' from p where who = 'both'), 'maybe', 'page has the church answer');
select is((select page -> 'group' -> 0 ->> 'dinnerRsvp' from p where who = 'both'), 'no', 'page has the dinner answer');
select is((select page -> 'group' -> 0 ->> 'attendsDinner' from p where who = 'church'), 'false',
  'someone at church only isn''t told others are at dinner');
select is((select page -> 'group' -> 0 ->> 'dinnerRsvp' from p where who = 'church'), 'waiting',
  'nor what they answered');
select is((select jsonb_array_length(page -> 'sections') from p where who = 'church'), 0,
  'songs are hidden at church only');
select is((select jsonb_array_length(page -> 'sections') from p where who = 'both'), 1, 'and shown at dinner');
reset role;

select is((select table_id from wedding.guests where id = '30000000-0000-0000-0000-0000000000a1'), null,
  'a dinner no gives up the seat');
select is((select count(*) from wedding.rsvp_answers where event = 'dinner'), 2::bigint,
  'history says which event');

update wedding.settings set reply_by = current_date - 1;
select throws_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'church', 'yes', null) $$,
  'P0001', 'rsvp-closed', 'answers close after the shared date');
update wedding.guests set reply_by = current_date + 7 where id = '30000000-0000-0000-0000-0000000000a1';
select lives_ok($$ select wedding_public.save_rsvp((select token from t where who = 'both'),
  '30000000-0000-0000-0000-0000000000a1', 'church', 'yes', null) $$,
  'someone invited later answers until their own date');

select * from finish();
rollback;
