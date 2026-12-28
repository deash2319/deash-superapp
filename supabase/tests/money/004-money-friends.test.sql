begin;
select plan(30);

-- Fixtures: Deon and Ash share a household; the outsider has a household of their own.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'deon@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'ash@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', '22222222-2222-2222-2222-222222222222');

-- Deon
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into money.friend_bills (id, household_id, spent_on, description)
    values ('f0000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2026-12-08', 'Hotpot')$$,
  'a member can log money to collect');
select results_eq(
  $$select owed_to, created_by from money.friend_bills$$,
  $$values ('11111111-1111-1111-1111-111111111111'::uuid, '11111111-1111-1111-1111-111111111111'::uuid)$$,
  'owed to whoever logs it unless it says otherwise');
select lives_ok(
  $$insert into money.friend_bills (id, household_id, owed_to, spent_on, description)
    values ('f0000000-0000-0000-0000-0000000000a2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '33333333-3333-3333-3333-333333333333', '2026-12-08', 'Tickets')$$,
  'a member can log money owed to the other member');
select throws_ok(
  $$insert into money.friend_bills (household_id, owed_to, spent_on, description)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
      '2026-12-08', 'Hotpot')$$,
  '42501', null, 'money cannot be owed to someone outside the household');
select throws_ok(
  $$update money.friend_bills set owed_to = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'nor be moved to them');
select throws_ok(
  $$insert into money.friend_bills (household_id, created_by, spent_on, description)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      '2026-12-08', 'Hotpot')$$,
  '42501', null, 'nobody can log a bill in someone else''s name');
select throws_ok(
  $$insert into money.friend_bills (household_id, spent_on, description)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', '2026-12-08', 'Planted')$$,
  '42501', null, 'nobody can log a bill in another household');

select lives_ok(
  $$insert into money.friend_shares (id, household_id, bill_id, name, owes_cents, paid_cents)
    values
      ('50000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'f0000000-0000-0000-0000-0000000000a1', 'Robin', 3001, 1000),
      ('50000000-0000-0000-0000-0000000000a2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'f0000000-0000-0000-0000-0000000000a1', 'Sam', 3000, 0)$$,
  'friends are added by name, with part paid or nothing');
select throws_ok(
  $$insert into money.friend_shares (household_id, bill_id, name, owes_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-0000000000a1',
      'Kit', 0)$$,
  '23514', null, 'a friend on a bill owes something');
select throws_ok(
  $$update money.friend_shares set paid_cents = -1
    where id = '50000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'a payment is never below zero');
select throws_ok(
  $$insert into money.friend_shares (household_id, bill_id, name, owes_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-0000000000a1',
      '', 100)$$,
  '23514', null, 'a friend needs a name');
select throws_ok(
  $$insert into money.friend_shares (household_id, bill_id, name, owes_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-0000000000ff',
      'Kit', 100)$$,
  '23503', null, 'a friend needs a bill');
select lives_ok(
  $$update money.friend_shares set paid_cents = 5000
    where id = '50000000-0000-0000-0000-0000000000a2'$$,
  'a friend can pay too much');
select throws_ok($$delete from money.friend_bills$$, '42501', null, 'bills cannot be hard deleted');
select throws_ok($$delete from money.friend_shares$$, '42501', null, 'nor can friends on them');

-- Ash sees the same and can change it.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select results_eq(
  $$select description from money.friend_bills order by description$$,
  $$values ('Hotpot'::text), ('Tickets'::text)$$, 'the partner sees every bill');
select results_eq(
  $$select name, paid_cents from money.friend_shares order by name$$,
  $$values ('Robin'::text, 1000::bigint), ('Sam'::text, 5000::bigint)$$,
  'and who has paid what');
select lives_ok(
  $$update money.friend_shares set paid_cents = 3001
    where id = '50000000-0000-0000-0000-0000000000a1'$$,
  'the partner can record a payment');
select results_eq(
  $$select paid_cents from money.friend_shares
    where id = '50000000-0000-0000-0000-0000000000a1'$$,
  $$values (3001::bigint)$$, 'and it is kept');
select lives_ok(
  $$insert into money.friend_shares (household_id, bill_id, name, owes_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-0000000000a1',
      'Kit', 100)$$,
  'the partner can add a friend');

-- The outsider sees and changes nothing, even from a household of their own.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select id from money.friend_bills$$, 'an outsider sees no bills');
select is_empty($$select id from money.friend_shares$$, 'and no friends');
select throws_ok(
  $$insert into money.friend_shares (household_id, bill_id, name, owes_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-0000000000a1',
      'Planted', 100)$$,
  '42501', null, 'an outsider cannot add a friend to a bill');
select throws_ok(
  $$insert into money.friend_shares (household_id, bill_id, name, owes_cents)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'f0000000-0000-0000-0000-0000000000a1',
      'Planted', 100)$$,
  '23503', null, 'nor by naming their own household');
update money.friend_shares set paid_cents = 0;
update money.friend_bills set description = 'changed by an outsider';

-- Deon again: nothing the outsider tried stuck, and deletes are soft.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select results_eq(
  $$select sum(paid_cents)::bigint from money.friend_shares$$, $$values (8001::bigint)$$,
  'an outsider cannot change payments');
select is_empty(
  $$select id from money.friend_bills where description = 'changed by an outsider'$$,
  'or bills');
select lives_ok(
  $$update money.friend_bills set is_deleted = true, deleted_at = now(),
      deleted_by = '11111111-1111-1111-1111-111111111111'
    where id = 'f0000000-0000-0000-0000-0000000000a1'$$,
  'a bill can be soft deleted');
select results_eq(
  $$select description from money.friend_bills where not is_deleted$$,
  $$values ('Tickets'::text)$$, 'and leaves the list');

-- Someone who left the household sees nothing any more.
reset role;
update core.household_members set is_deleted = true
  where user_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is_empty($$select id from money.friend_bills$$, 'a former member sees no bills');
select is_empty($$select id from money.friend_shares$$, 'or friends');

select * from finish();
rollback;
