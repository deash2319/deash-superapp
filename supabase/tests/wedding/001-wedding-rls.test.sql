begin;
select plan(27);

-- Fixtures: two people share a household; the outsider has a household of their own.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'planner@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'partner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff', '22222222-2222-2222-2222-222222222222');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Settings
select lives_ok(
  $$insert into wedding.settings (id, household_id, wedding_date, budget_cents)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2030-06-01', 800000)$$,
  'a member can set the wedding date and budget');
select throws_ok(
  $$insert into wedding.settings (household_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  '23505', null, 'a household has one live settings row');
select throws_ok(
  $$update wedding.settings set default_table_seats = 0
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '23514', null, 'a table has at least one seat by default');

-- Invites and guests
-- What each person is invited to and answered is on the guest (ADR-0011 amendment); the invite
-- (a group) has only its name and notes.
select lives_ok(
  $$insert into wedding.invites (id, household_id, name)
    values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Sample family')$$,
  'a member can add an invite');
select throws_ok(
  $$insert into wedding.guests (household_id, invite_id, name, rsvp)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Someone', 'unsure')$$,
  '23514', null, 'RSVP is waiting, yes, no or maybe');
select throws_ok(
  $$insert into wedding.guests (household_id, invite_id, name, dietary)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Someone', array['keto'])$$,
  '23514', null, 'dietary needs come from the list; anything else goes in dietary_other');
select throws_ok(
  $$insert into wedding.invites (household_id, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '')$$,
  '23514', null, 'an invite has a name');
select throws_ok(
  $$insert into wedding.invites (household_id, name)
    values ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'Someone')$$,
  '42501', null, 'a member cannot add an invite to another household');

select lives_ok(
  $$insert into wedding.tables (id, household_id, name, seats)
    values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Table 1', 6)$$,
  'a member can add a table');
select throws_ok(
  $$insert into wedding.tables (household_id, name, seats)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Table 2', 0)$$,
  '23514', null, 'a table has at least one seat');

select lives_ok(
  $$insert into wedding.guests (id, household_id, invite_id, name, table_id, seated_at)
    values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Guest One',
      'dddddddd-dddd-dddd-dddd-dddddddddddd', now())$$,
  'a member can add a guest to an invite and seat them');
select lives_ok(
  $$insert into wedding.guests (household_id, invite_id, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Guest Two')$$,
  'a guest can be not seated yet');
select throws_ok(
  $$insert into wedding.guests (household_id, invite_id, name, table_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Guest Three', 'dddddddd-dddd-dddd-dddd-dddddddddddd')$$,
  '23514', null, 'a seated guest has the time they were seated');
select throws_ok(
  $$insert into wedding.guests (household_id, invite_id, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '99999999-9999-9999-9999-999999999999',
      'Nobody')$$,
  '23503', null, 'a guest belongs to an invite that exists');
select lives_ok(
  $$update wedding.guests set table_id = null, seated_at = null
    where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
  'a member can unseat a guest');

-- Vendors and expenses
select lives_ok(
  $$insert into wedding.vendors (id, household_id, name, category, contact_name, phone)
    values ('12121212-1212-1212-1212-121212121212', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Sample Florist', 'flowers', 'Sam', '+65 0000 0000')$$,
  'a member can add a vendor');
select throws_ok(
  $$insert into wedding.vendors (household_id, name, category)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Band', 'music')$$,
  '23514', null, 'a vendor category comes from the list');
select lives_ok(
  $$insert into wedding.expenses
      (household_id, description, category, amount_cents, paid_on, vendor_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Flowers deposit', 'flowers', 30000,
      '2030-01-10', '12121212-1212-1212-1212-121212121212')$$,
  'a member can record a paid deposit for a vendor');
select lives_ok(
  $$insert into wedding.expenses (household_id, description, category, amount_cents, due_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Dress balance', 'attire', 120000,
      '2030-05-01')$$,
  'a member can record a payment still to pay');
select throws_ok(
  $$insert into wedding.expenses (household_id, description, category, amount_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Free', 'other', 0)$$,
  '23514', null, 'a payment is more than zero');

-- To-dos
select lives_ok(
  $$insert into wedding.todos (id, household_id, title)
    values ('13131313-1313-1313-1313-131313131313', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Book the photographer')$$,
  'a member can add a to-do');
select throws_ok(
  $$insert into wedding.todos (household_id, title, done_at)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Odd', now())$$,
  '23514', null, 'only a done to-do has a done time');

-- The partner sees and changes the same plan; soft deletes only.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select lives_ok(
  $$update wedding.todos set is_done = true, done_at = now()
    where id = '13131313-1313-1313-1313-131313131313'$$,
  'the partner can tick off a to-do');
select is(
  (select count(*)::int from wedding.guests where not is_deleted), 2,
  'the partner sees both guests');
select lives_ok(
  $$update wedding.invites set is_deleted = true, deleted_at = now()
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'a member can soft delete an invite');
select throws_ok($$delete from wedding.guests$$, '42501', null, 'nobody can hard delete a guest');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty(
  $$select id from wedding.settings union all select id from wedding.invites
    union all select id from wedding.guests union all select id from wedding.tables
    union all select id from wedding.vendors union all select id from wedding.expenses
    union all select id from wedding.todos$$,
  'an outsider sees nothing');

select * from finish();
rollback;
