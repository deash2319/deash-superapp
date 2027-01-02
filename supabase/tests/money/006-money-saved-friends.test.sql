begin;
select plan(64);

-- Fixtures: two people share a household; the outsider has a household of their own.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'two@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', '22222222-2222-2222-2222-222222222222');

set local role authenticated;

-- The outsider has a friend of their own, which nobody at home may use.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into money.friends (id, household_id, name) values
  ('f0000000-0000-0000-0000-000000000099', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'Elsewhere');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Who can do what ---------------------------------------------------------------------------------
select lives_ok(
  $$insert into money.friends (id, household_id, name) values
    ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Mei'),
    ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'mei')$$,
  'a member can add friends, also two of the same name');
select lives_ok(
  $$insert into money.friend_groups (id, household_id, name, icon) values
    ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Crew', '💃')$$,
  'and a group');
select lives_ok(
  $$insert into money.friend_group_members (household_id, group_id, friend_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001',
      'f0000000-0000-0000-0000-000000000001')$$,
  'and put a friend in it');
select throws_ok(
  $$insert into money.friend_group_members (household_id, group_id, friend_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001',
      'f0000000-0000-0000-0000-000000000001')$$,
  '23505', null, 'once');
select throws_ok(
  $$insert into money.friend_group_members (household_id, group_id, friend_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001',
      'f0000000-0000-0000-0000-000000000099')$$,
  '23503', null, 'but not another household''s friend');
select throws_ok(
  $$insert into money.friends (household_id, name)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'Kai')$$,
  '42501', null, 'nobody adds a friend to another household');
select throws_ok(
  $$insert into money.friends (household_id, name, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Kai', '33333333-3333-3333-3333-333333333333')$$,
  '42501', null, 'or in someone else''s name');
select throws_ok(
  $$insert into money.friend_payments (household_id, friend_id, member_id, direction, amount_cents, paid_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000001',
      '22222222-2222-2222-2222-222222222222', 'to-member', 100, '2026-12-01')$$,
  '42501', null, 'a payment is with someone in the household');
select throws_ok(
  $$insert into money.friend_payments (household_id, friend_id, member_id, direction, amount_cents, paid_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000001',
      '11111111-1111-1111-1111-111111111111', 'to-member', -100, '2026-12-01')$$,
  '23514', null, 'and is never less than nothing');
select throws_ok($$delete from money.friends$$, '42501', null, 'friends cannot be hard deleted');
select throws_ok($$delete from money.friend_groups$$, '42501', null, 'nor groups');
select throws_ok($$delete from money.friend_group_members$$, '42501', null, 'nor who is in them');
select throws_ok($$delete from money.friend_payments$$, '42501', null, 'nor payments');

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*) from money.friends), 2::bigint, 'the partner sees the same friends');
select lives_ok(
  $$update money.friends set name = 'Mei Lin' where id = 'f0000000-0000-0000-0000-000000000002'$$,
  'and can rename one');
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*) from money.friends), 1::bigint, 'the outsider sees only their own');
select is((select count(*) from money.friend_groups), 0::bigint, 'no groups');
select is((select count(*) from money.friend_group_members), 0::bigint, 'and nobody in them');
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(
  (select name from money.friends where id = 'f0000000-0000-0000-0000-000000000002'),
  'Mei Lin', 'a rename shows for both');

-- Bills -------------------------------------------------------------------------------------------
select lives_ok(
  $$insert into money.friend_bills
      (id, household_id, owed_to, paid_by_friend, spent_on, description, amount_cents, present)
    values
    ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '11111111-1111-1111-1111-111111111111', null, '2026-12-08', 'Tickets', 12000,
      array['11111111-1111-1111-1111-111111111111', 'f0000000-0000-0000-0000-000000000001']::uuid[]),
    ('b0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      null, 'f0000000-0000-0000-0000-000000000001', '2026-12-09', 'Brunch', 4000, null)$$,
  'a bill is paid by one of you or by a friend');
select throws_ok(
  $$insert into money.friend_bills (household_id, owed_to, spent_on, description)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, '2026-12-08', 'Nobody')$$,
  '23514', null, 'never by nobody');
select throws_ok(
  $$insert into money.friend_bills (household_id, owed_to, paid_by_friend, spent_on, description)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'f0000000-0000-0000-0000-000000000001', '2026-12-08', 'Both')$$,
  '23514', null, 'or by two');
select throws_ok(
  $$insert into money.friend_bills (household_id, owed_to, paid_by_friend, spent_on, description)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null,
      'f0000000-0000-0000-0000-000000000099', '2026-12-08', 'Stranger')$$,
  '23503', null, 'or by another household''s friend');
select lives_ok(
  $$insert into money.friend_shares
      (id, household_id, bill_id, name, friend_id, member_id, direction, owes_cents)
    values
    ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'b0000000-0000-0000-0000-000000000001', 'Mei', 'f0000000-0000-0000-0000-000000000001',
      '11111111-1111-1111-1111-111111111111', 'to-member', 6000),
    ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'b0000000-0000-0000-0000-000000000002', 'Mei', 'f0000000-0000-0000-0000-000000000001',
      '11111111-1111-1111-1111-111111111111', 'to-friend', 2000)$$,
  'what is owed goes either way');
select throws_ok(
  $$update money.friend_shares set member_id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'and is never with someone outside the household');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  4000::bigint, 'the two net off');

-- Payments ----------------------------------------------------------------------------------------
prepare pay as select money.record_friend_payment($1, 'f0000000-0000-0000-0000-000000000001',
  '11111111-1111-1111-1111-111111111111', $2, $3, '2026-12-12', $4, $5);

select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000001', 'to-member', 1000, 4000, '{}')$$,
  array['saved'], 'a part payment is saved');
select is(
  (select count(*) from money.friend_shares where settled_by is not null), 0::bigint,
  'and settles nothing');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000001', 'to-member', 1000, 4000, '{}')$$,
  array['saved'], 'sent again, it is saved already');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000001', 'to-member', 4000, 4000,
    '{c0000000-0000-0000-0000-000000000001,c0000000-0000-0000-0000-000000000002}')$$,
  array['changed-meanwhile'], 'sent again with another amount, it is not said to be saved');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  3000::bigint, 'and counts once');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000002', 'to-member', 4000, 4000,
    '{c0000000-0000-0000-0000-000000000001,c0000000-0000-0000-0000-000000000002}')$$,
  array['changed-meanwhile'], 'nothing is saved on a balance that is no longer true');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000002', 'to-member', 3000, 3000,
    '{c0000000-0000-0000-0000-000000000001}')$$,
  array['changed-meanwhile'], 'or when there is more open than was on the screen');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000002', 'to-member', 2000, 3000,
    '{c0000000-0000-0000-0000-000000000001,c0000000-0000-0000-0000-000000000002}')$$,
  array['changed-meanwhile'], 'a part of it never settles everything');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000002', 'to-member', 3000, 3000,
    '{c0000000-0000-0000-0000-000000000002,c0000000-0000-0000-0000-000000000001}')$$,
  array['saved'], 'the whole of it is saved');
select is(
  (select count(*) from money.friend_shares
   where settled_by = 'd0000000-0000-0000-0000-000000000002'), 2::bigint,
  'and settles every entry, in both directions');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  0::bigint, 'leaving nothing');
select is(
  money.undo_friend_payment('d0000000-0000-0000-0000-000000000002'), 'saved', 'it can be undone');
select is(
  (select count(*) from money.friend_shares where settled_by is not null), 0::bigint,
  'which opens the entries again');
select is(
  money.undo_friend_payment('d0000000-0000-0000-0000-000000000002'), 'not-found', 'once');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000002', 'to-member', 3000, 3000,
    '{c0000000-0000-0000-0000-000000000002,c0000000-0000-0000-0000-000000000001}')$$,
  array['changed-meanwhile'], 'an undone payment that is sent again is not said to be saved');
select is(
  (select deleted_by from money.friend_payments where id = 'd0000000-0000-0000-0000-000000000002'),
  '11111111-1111-1111-1111-111111111111'::uuid, 'and the payment is only marked as deleted');
update money.friend_bills set is_deleted = true where id = 'b0000000-0000-0000-0000-000000000002';
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  5000::bigint, 'a deleted bill is owed no more, also if its shares were missed');

-- Saving a bill with its shares, all at once -----------------------------------------------------
prepare save as select money.save_friend_bill(
  jsonb_build_object(
    'id', 'b0000000-0000-0000-0000-000000000009',
    'household_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'owed_to', $1::uuid, 'paid_by_friend', $2::uuid, 'spent_on', '2026-12-11',
    'description', 'Lunch', 'note', null, 'amount_cents', 3000, 'present', null,
    'created_at', '2026-12-11T04:00:00Z'), $3);
create function pg_temp.share(p_id int, p_friend int, p_direction text, p_cents int) returns jsonb
language sql as $$
  select jsonb_build_object(
    'id', 'c0000000-0000-0000-0000-00000000009' || p_id,
    'friend_id', 'f0000000-0000-0000-0000-00000000000' || p_friend,
    'member_id', '11111111-1111-1111-1111-111111111111',
    'direction', p_direction, 'owes_cents', p_cents, 'position', p_id)
$$;
select results_eq(
  $$execute save('11111111-1111-1111-1111-111111111111', null, jsonb_build_array(
    pg_temp.share(1, 1, 'to-member', 1000), pg_temp.share(2, 2, 'to-member', 1000)))$$,
  array['saved'], 'a bill is saved with its shares');
select is(
  (select string_agg(name, ',' order by position) from money.friend_shares
   where bill_id = 'b0000000-0000-0000-0000-000000000009' and not is_deleted),
  'Mei,Mei Lin', 'for the friends it names');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000009', 'to-member', 6000, 6000,
    '{c0000000-0000-0000-0000-000000000001,c0000000-0000-0000-0000-000000000091}')$$,
  array['saved'], 'one of them is settled');
select results_eq(
  $$execute save(null, 'f0000000-0000-0000-0000-000000000001', jsonb_build_array(
    pg_temp.share(1, 1, 'to-friend', 1500)))$$,
  array['saved'], 'then it turns out that the friend had paid');
select results_eq(
  $$select id, member_id, direction, settled_by, is_deleted from money.friend_shares
    where bill_id = 'b0000000-0000-0000-0000-000000000009' order by id$$,
  $$values
    ('c0000000-0000-0000-0000-000000000091'::uuid, '11111111-1111-1111-1111-111111111111'::uuid,
      'to-friend', 'd0000000-0000-0000-0000-000000000009'::uuid, false),
    ('c0000000-0000-0000-0000-000000000092'::uuid, '11111111-1111-1111-1111-111111111111'::uuid,
      'to-member', null::uuid, true)$$,
  'the debt turns round and stays settled and with the same person, and the other is gone');
select results_eq(
  $$execute save('33333333-3333-3333-3333-333333333333', null, '[]')$$,
  array['saved'], 'the payer can change back');
select is(
  money.undo_friend_payment('d0000000-0000-0000-0000-000000000001'), 'saved',
  'payments can be undone in any order');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  0::bigint, 'and the balance follows');
update money.friend_bills set is_deleted = true where id = 'b0000000-0000-0000-0000-000000000009';
select results_eq(
  $$execute save('11111111-1111-1111-1111-111111111111', null, '[]')$$,
  array['not-found'], 'a deleted bill is not saved again');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok(
  $$execute save('11111111-1111-1111-1111-111111111111', null, '[]')$$,
  null, null, 'the outsider cannot save a bill here');
select results_eq(
  $$execute pay('d0000000-0000-0000-0000-000000000003', 'to-member', 1000, 0, '{}')$$,
  array['not-found'], 'or record a payment from this friend');
select is(
  money.undo_friend_payment('d0000000-0000-0000-0000-000000000009'), 'not-found',
  'or undo one');
set local role anon;
select throws_ok(
  $$select money.undo_friend_payment('d0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'and nobody can without signing in');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- The app that was live before still writes typed names and a running total -------------------------
insert into money.friend_bills (id, household_id, owed_to, spent_on, description) values
  ('b0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', '2026-12-10', 'Old bill');
insert into money.friend_shares (id, household_id, bill_id, name, owes_cents, paid_cents) values
  ('c0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'b0000000-0000-0000-0000-000000000003', 'MEI', 2000, 0),
  ('c0000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'b0000000-0000-0000-0000-000000000003', 'Kai', 3000, 500);
select is(
  (select friend_id from money.friend_shares where id = 'c0000000-0000-0000-0000-000000000003'),
  'f0000000-0000-0000-0000-000000000001'::uuid, 'a typed name finds the saved friend');
select is(
  (select f.name from money.friend_shares s join money.friends f on f.id = s.friend_id
   where s.id = 'c0000000-0000-0000-0000-000000000004'), 'Kai', 'or becomes one');
select is(
  (select money.friend_balance(friend_id, '11111111-1111-1111-1111-111111111111')
   from money.friend_shares where id = 'c0000000-0000-0000-0000-000000000004'),
  2500::bigint, 'what was paid already is a payment');
update money.friend_shares set paid_cents = 3000 where id = 'c0000000-0000-0000-0000-000000000004';
select is(
  (select money.friend_balance(friend_id, '11111111-1111-1111-1111-111111111111')
   from money.friend_shares where id = 'c0000000-0000-0000-0000-000000000004'),
  0::bigint, 'and the rest is another');
select isnt(
  (select settled_by from money.friend_shares where id = 'c0000000-0000-0000-0000-000000000004'),
  null, 'that settles it');
update money.friend_shares set paid_cents = 1000 where id = 'c0000000-0000-0000-0000-000000000004';
select is(
  (select money.friend_balance(friend_id, '11111111-1111-1111-1111-111111111111')
   from money.friend_shares where id = 'c0000000-0000-0000-0000-000000000004'),
  2000::bigint, 'a payment taken back is owed again');
select is(
  (select settled_by from money.friend_shares where id = 'c0000000-0000-0000-0000-000000000004'),
  null, 'and open again');
update money.friend_bills set owed_to = '33333333-3333-3333-3333-333333333333'
where id = 'b0000000-0000-0000-0000-000000000003';
select is(
  (select count(*) from money.friend_shares
   where bill_id = 'b0000000-0000-0000-0000-000000000003'
     and member_id = '33333333-3333-3333-3333-333333333333'),
  2::bigint, 'a bill moved to the other of you moves what is owed for it');

select * from finish();
rollback;
