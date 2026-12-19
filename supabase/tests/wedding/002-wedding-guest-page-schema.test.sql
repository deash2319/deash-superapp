begin;
select plan(12);

-- Fixtures: two households, one member each.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');
insert into core.households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Home'),
  ('10000000-0000-0000-0000-000000000002', 'Other');
insert into core.household_members (household_id, user_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c');

insert into wedding.invites (id, household_id, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Tan family');
insert into wedding.guests (id, household_id, invite_id, name, code) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', 'Julian', 'Tan1234');

select throws_ok(
  $$ update wedding.guests set side = null where id = '30000000-0000-0000-0000-000000000001' $$,
  '23502', null, 'guests side cannot be null');
select throws_ok(
  $$ update wedding.guests set side = 'neither' where id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'guests side is deon, ash or both');
select throws_ok(
  $$ insert into wedding.guests (household_id, invite_id, name, code) values
     ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Mei', 'tan1234') $$,
  '23505', null, 'guest code is unique ignoring case');
select throws_ok(
  $$ update wedding.guests set code = 'no spaces' where id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'guest code is letters, digits and dashes');
select throws_ok(
  $$ update wedding.guests set rsvp = 'yes', check_back_on = '2027-06-01'
     where id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'check_back_on only with maybe');
select lives_ok(
  $$ update wedding.guests set rsvp = 'maybe', check_back_on = '2027-06-01'
     where id = '30000000-0000-0000-0000-000000000001' $$,
  'rsvp accepts maybe');

-- Backfill: the migration's block, run again on a fresh invite.
insert into wedding.invites (id, household_id, name, rsvp, attends_church, attends_dinner, dietary) values
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Lim', 'yes', false, true,
   array['halal']);
insert into wedding.guests (household_id, invite_id, name) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'Lim 1'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'Lim 2');
select wedding.backfill_guests_from_invites();
select is(
  (select count(*) from wedding.guests
   where invite_id = '20000000-0000-0000-0000-000000000002'
     and rsvp = 'yes' and attends_dinner and not attends_church and dietary = array['halal']),
  2::bigint, 'backfill copies invite rsvp, church, dinner and dietary to its guests');

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'wedding' and c.relkind = 'r'
       and has_table_privilege('authenticated', c.oid, 'DELETE') $$,
  'authenticated cannot delete from any wedding table');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'wedding' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every wedding table has row level security');
select ok(
  not has_table_privilege('authenticated', 'wedding.rsvp_answers', 'UPDATE'),
  'rsvp_answers is append-only for members');

insert into wedding.guest_placeholders (household_id, guest_id, key, value) values
  ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'personal', 'Hello');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from wedding.guest_placeholders), 0::bigint,
  'members of another household cannot read guest_placeholders');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*) from wedding.guest_placeholders), 1::bigint,
  'members of the household read their guest_placeholders');

select * from finish();
rollback;
