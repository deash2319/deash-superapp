begin;
select plan(23);

-- Fixtures: two members share a household; the outsider does not.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'deon@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'ash@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'calendar' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every calendar table has row level security');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'calendar' and c.relkind = 'r'
       and not exists (select 1 from pg_attribute a
                       where a.attrelid = c.oid and a.attname = 'is_deleted') $$,
  'every calendar table can be soft deleted');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'calendar' and c.relkind = 'r'
       and has_table_privilege('authenticated', c.oid, 'DELETE') $$,
  'authenticated cannot delete from any calendar table');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into calendar.badges (id, household_id, member_id, name, colour, position) values
      ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        '33333333-3333-3333-3333-333333333333', 'ash', '#1F8A70', 0),
      ('b0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        '11111111-1111-1111-1111-111111111111', 'deon', '#5B5FEF', 1),
      ('b0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        null, 'us', '#C9A036', 2)$$,
  'a member can add a badge for each member and one shared badge');
select throws_ok(
  $$insert into calendar.badges (household_id, member_id, name, colour)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'both', '#000000')$$,
  '23505', null, 'a household has one shared badge');
select throws_ok(
  $$insert into calendar.badges (household_id, member_id, name, colour)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'me', '#000000')$$,
  '23505', null, 'a member has one badge');
select throws_ok(
  $$insert into calendar.badges (household_id, member_id, name, colour)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'them', '#000000')$$,
  '42501', null, 'a badge cannot stand for someone outside the household');
select throws_ok(
  $$update calendar.badges set colour = 'teal' where id = 'b0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'a badge colour is a hex colour');

select lives_ok(
  $$insert into calendar.events (id, household_id, badge_id, title, starts_at, source, source_ref)
    values ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'b0000000-0000-0000-0000-000000000003', 'dinner', now(), 'deashcal', 'old-1')$$,
  'a member can add an event');
select throws_ok(
  $$insert into calendar.events (household_id, badge_id, title, starts_at, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000003',
      'dinner again', now(), 'deashcal', 'old-1')$$,
  '23505', null, 'an imported event is added only once');
select throws_ok(
  $$insert into calendar.events (household_id, badge_id, title, starts_at, is_all_day, day_period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000003',
      'trip', now(), true, 'am')$$,
  '23514', null, 'an all-day event has no am or pm');
select throws_ok(
  $$insert into calendar.events (household_id, badge_id, title, starts_at, ends_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000003',
      'backwards', now(), now() - interval '1 hour')$$,
  '23514', null, 'an event ends after it starts');
select throws_ok(
  $$insert into calendar.events (household_id, badge_id, title, starts_at, recurs_until)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000003',
      'once', now(), current_date + 7)$$,
  '23514', null, 'only a repeating event has an until date');
select throws_ok(
  $$insert into calendar.events (household_id, badge_id, title, starts_at, link)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000003',
      'bad link', now(), 'javascript:alert(1)')$$,
  '23514', null, 'a link is a web address');
select lives_ok(
  $$update calendar.events set skipped_dates = array[current_date]
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'a member can skip one day of an event');

select lives_ok(
  $$insert into calendar.event_seen (household_id, event_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001')$$,
  'a member can mark an event as seen');
select throws_ok(
  $$insert into calendar.event_seen (household_id, event_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001')$$,
  '23505', null, 'an event is marked seen once per person');
select throws_ok(
  $$insert into calendar.event_seen (household_id, event_id, user_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001',
      '33333333-3333-3333-3333-333333333333')$$,
  '42501', null, 'nobody marks events seen for someone else');

select lives_ok(
  $$update calendar.events set is_deleted = true, deleted_at = now()
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'a member can soft delete an event');
select lives_ok(
  $$insert into calendar.events (household_id, badge_id, title, starts_at, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000003',
      'dinner', now(), 'deashcal', 'old-1')$$,
  'a soft-deleted import key can be used again');

select throws_ok($$delete from calendar.events$$, '42501', null, 'nobody can hard delete an event');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select * from calendar.badges$$, 'an outsider sees no badges');
select is_empty($$select * from calendar.events$$, 'an outsider sees no events');

select * from finish();
rollback;
