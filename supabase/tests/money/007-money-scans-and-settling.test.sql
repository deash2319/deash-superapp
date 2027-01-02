begin;
select plan(58);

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
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Settling ----------------------------------------------------------------------------------------
-- One paid 40 and is owed 20; two paid 10 and is owed 5. So two owes one 15.
insert into money.shared_expenses
  (id, household_id, spent_on, description, amount_cents, paid_by, other_owes_cents)
values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01',
    'Ramen', 4000, '11111111-1111-1111-1111-111111111111', 2000),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-02',
    'Taxi', 1000, '33333333-3333-3333-3333-333333333333', 500);
select is(
  money.us_balance('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  1500::bigint, 'bills both ways net off');
select is(
  money.us_balance('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  -1500::bigint, 'and the other side is the same turned round');

prepare settle as select money.settle_up($1, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111',
  $2, '2026-12-31', null, $3, $4);
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000001', 500, 1500, '{}')$$,
  array['saved'], 'a part payment is saved');
select is(
  (select count(*) from money.shared_expenses where settled_by is not null), 0::bigint,
  'and settles no bill');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000001', 500, 1500, '{}')$$,
  array['saved'], 'sent again, it is saved already');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000001', 1000, 1000, '{}')$$,
  array['changed-meanwhile'], 'but not with another amount');
select is(
  money.us_balance('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  1000::bigint, 'it counts once');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000002', 1500, 1500,
    '{a0000000-0000-0000-0000-000000000001,a0000000-0000-0000-0000-000000000002}')$$,
  array['changed-meanwhile'], 'nothing is saved on a balance that is no longer true');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000002', 1000, 1000,
    '{a0000000-0000-0000-0000-000000000001}')$$,
  array['changed-meanwhile'], 'or when there is another bill than was on the screen');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000002', 900, 1000,
    '{a0000000-0000-0000-0000-000000000001,a0000000-0000-0000-0000-000000000002}')$$,
  array['changed-meanwhile'], 'a part of it never settles the bills');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000002', 1000, 1000,
    '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000001}')$$,
  array['saved'], 'the whole of it is saved');
select is(
  (select count(*) from money.shared_expenses
   where settled_by = '50000000-0000-0000-0000-000000000002'), 2::bigint, 'and settles every bill');
select is(
  money.us_balance('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  0::bigint, 'leaving the two even');
select is(
  money.undo_settlement('50000000-0000-0000-0000-000000000002'), 'saved', 'it can be undone');
select is(
  (select count(*) from money.shared_expenses where settled_by is not null), 0::bigint,
  'which opens the bills again');
select is(
  money.undo_settlement('50000000-0000-0000-0000-000000000002'), 'not-found', 'once');
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000002', 1000, 1000,
    '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000001}')$$,
  array['changed-meanwhile'], 'an undone payment that is sent again is not said to be saved');
select is(money.undo_settlement('50000000-0000-0000-0000-000000000001'), 'saved', 'so can the part');
update money.shared_expenses set other_owes_cents = 500
where id = 'a0000000-0000-0000-0000-000000000001';
select results_eq(
  $$execute settle('50000000-0000-0000-0000-000000000003', 0, 0,
    '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000001}')$$,
  array['saved'], 'bills that cancel out are settled with nothing');
select throws_ok(
  $$insert into money.settlements (household_id, from_id, to_id, amount_cents, settled_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      '33333333-3333-3333-3333-333333333333', -1, '2026-12-31')$$,
  '23514', null, 'a payment is never less than nothing');

-- Scans -------------------------------------------------------------------------------------------
insert into money.friends (id, household_id, name) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Mei');
create function pg_temp.scan(p_paid_by uuid, p_friend uuid, p_description text) returns jsonb
language sql as $$
  select jsonb_build_object(
    'id', 'ca000000-0000-0000-0000-000000000001',
    'household_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'spent_on', '2027-01-02', 'description', p_description, 'paid_by', p_paid_by,
    'paid_by_friend', p_friend, 'service_percent', 10, 'gst_percent', 9,
    'present', jsonb_build_array('11111111-1111-1111-1111-111111111111',
      '33333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-000000000001'),
    'created_at', '2027-01-02T04:00:00Z')
$$;
create function pg_temp.item(p_id int, p_name text, p_cents int, variadic p_had text[]) returns jsonb
language sql as $$
  select jsonb_build_object('id', 'cb000000-0000-0000-0000-00000000000' || p_id, 'name', p_name,
    'amount_cents', p_cents, 'had', to_jsonb(p_had), 'position', p_id)
$$;
create function pg_temp.expense(p_amount int, p_owes int) returns jsonb language sql as $$
  select jsonb_build_object('id', 'a0000000-0000-0000-0000-000000000009', 'spent_on', '2027-01-02',
    'description', 'Steamboat', 'amount_cents', p_amount,
    'paid_by', '11111111-1111-1111-1111-111111111111', 'other_owes_cents', p_owes,
    'service_percent', 10, 'gst_percent', 9, 'created_at', '2027-01-02T04:00:00Z')
$$;
create function pg_temp.bill(p_owed_to uuid, p_friend uuid) returns jsonb language sql as $$
  select jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000009',
    'household_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owed_to', p_owed_to,
    'paid_by_friend', p_friend, 'spent_on', '2027-01-02', 'description', 'Steamboat',
    'amount_cents', 8993, 'created_at', '2027-01-02T04:00:00Z')
$$;
create function pg_temp.share(p_id int, p_member uuid, p_direction text, p_cents int) returns jsonb
language sql as $$
  select jsonb_build_object('id', 'c0000000-0000-0000-0000-00000000000' || p_id,
    'friend_id', 'f0000000-0000-0000-0000-000000000001', 'member_id', p_member,
    'direction', p_direction, 'owes_cents', p_cents, 'position', p_id)
$$;

select is(
  money.save_scan(
    pg_temp.scan('11111111-1111-1111-1111-111111111111', null, 'Steamboat'),
    jsonb_build_array(
      pg_temp.item(1, 'Set', 4800, '11111111-1111-1111-1111-111111111111',
        '33333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-000000000001'),
      pg_temp.item(2, 'Beer', 1200, 'f0000000-0000-0000-0000-000000000001')),
    pg_temp.expense(3777, 1439),
    pg_temp.bill('11111111-1111-1111-1111-111111111111', null),
    jsonb_build_array(
      pg_temp.share(1, '11111111-1111-1111-1111-111111111111', 'to-member', 2338))),
  'saved', 'a scan is saved with both its parts');
select is((select count(*) from money.scan_items), 2::bigint, 'and its items');
select results_eq(
  $$select amount_cents, other_owes_cents from money.shared_expenses
    where scan_id = 'ca000000-0000-0000-0000-000000000001'$$,
  $$values (3777::bigint, 1439::bigint)$$, 'its part in Us is what the two of them had');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  2338::bigint, 'and the friend owes the rest');
update money.shared_expenses
set note = 'With the dance crew', settled_by = '50000000-0000-0000-0000-000000000003'
where scan_id = 'ca000000-0000-0000-0000-000000000001';

select is(
  money.save_scan(
    pg_temp.scan('11111111-1111-1111-1111-111111111111', null, 'Steamboat House'),
    jsonb_build_array(
      pg_temp.item(2, 'Beer', 1500, '11111111-1111-1111-1111-111111111111'),
      pg_temp.item(3, 'Tea', 300, 'f0000000-0000-0000-0000-000000000001')),
    pg_temp.expense(4000, 1500),
    pg_temp.bill('11111111-1111-1111-1111-111111111111', null),
    jsonb_build_array(
      pg_temp.share(1, '11111111-1111-1111-1111-111111111111', 'to-member', 360))),
  'saved', 'it can be changed');
select results_eq(
  $$select name, amount_cents from money.scan_items where not is_deleted order by position$$,
  $$values ('Beer', 1500::bigint), ('Tea', 300::bigint)$$, 'items change, come and go');
select results_eq(
  $$select amount_cents, note, settled_by from money.shared_expenses
    where scan_id = 'ca000000-0000-0000-0000-000000000001'$$,
  $$values (4000::bigint, 'With the dance crew',
    '50000000-0000-0000-0000-000000000003'::uuid)$$,
  'the bill in Us follows, and keeps its note and what settled it');

select is(
  money.save_scan(
    pg_temp.scan(null, 'f0000000-0000-0000-0000-000000000001', 'Steamboat House'),
    jsonb_build_array(pg_temp.item(2, 'Beer', 1500, '11111111-1111-1111-1111-111111111111')),
    null,
    pg_temp.bill(null, 'f0000000-0000-0000-0000-000000000001'),
    jsonb_build_array(
      pg_temp.share(1, '11111111-1111-1111-1111-111111111111', 'to-friend', 1000),
      pg_temp.share(2, '33333333-3333-3333-3333-333333333333', 'to-friend', 800))),
  'saved', 'a friend can turn out to have paid');
select is(
  (select count(*) from money.shared_expenses
   where scan_id = 'ca000000-0000-0000-0000-000000000001' and not is_deleted),
  0::bigint, 'then nothing of it is in Us');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333'),
  -800::bigint, 'and each of the two owes the friend their own share');

select throws_ok(
  $$select money.save_scan(
    pg_temp.scan('11111111-1111-1111-1111-111111111111', null, 'Half'),
    jsonb_build_array(pg_temp.item(2, 'Beer', 1500, '11111111-1111-1111-1111-111111111111')),
    pg_temp.expense(100, 200), null, '[]')$$,
  '23514', null, 'a part that cannot be right stops all of it');
select results_eq(
  $$select description, paid_by_friend from money.scans$$,
  $$values ('Steamboat House', 'f0000000-0000-0000-0000-000000000001'::uuid)$$,
  'so the scan is as it was');
select is(
  (select count(*) from money.friend_bills
   where scan_id = 'ca000000-0000-0000-0000-000000000001' and not is_deleted),
  1::bigint, 'with its friends'' part');

select throws_ok(
  $$insert into money.friend_bills (household_id, owed_to, spent_on, description, scan_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      '2027-01-02', 'Twice', 'ca000000-0000-0000-0000-000000000001')$$,
  '23505', null, 'a scan has one friends'' part at most');
select throws_ok(
  $$insert into money.scan_items (household_id, scan_id, name, amount_cents, had)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'Nobody''s', 100, '{}')$$,
  '23514', null, 'somebody had every item');
select throws_ok($$delete from money.scans$$, '42501', null, 'scans cannot be hard deleted');
select throws_ok($$delete from money.scan_items$$, '42501', null, 'nor items');

-- The other member, and the outsider --------------------------------------------------------------
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*) from money.scans), 1::bigint, 'the partner sees the scan');
select is(
  money.save_scan(
    pg_temp.scan(null, 'f0000000-0000-0000-0000-000000000001', 'Steamboat'),
    jsonb_build_array(pg_temp.item(2, 'Beer', 1500, '11111111-1111-1111-1111-111111111111')),
    null,
    pg_temp.bill(null, 'f0000000-0000-0000-0000-000000000001'),
    jsonb_build_array(
      pg_temp.share(2, '33333333-3333-3333-3333-333333333333', 'to-friend', 800))),
  'saved', 'and can change it');
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*) from money.scans), 0::bigint, 'the outsider does not');
select is((select count(*) from money.scan_items), 0::bigint, 'nor the items');
select throws_ok(
  $$select money.save_scan(
    pg_temp.scan('11111111-1111-1111-1111-111111111111', null, 'Mine now'), '[]', null, null, '[]')$$,
  null, null, 'and cannot save one here');
select is(
  money.delete_scan('ca000000-0000-0000-0000-000000000001'), 'not-found', 'or delete it');
select is(
  money.undo_settlement('50000000-0000-0000-0000-000000000003'), 'not-found', 'or undo a payment');
select throws_ok(
  $$execute settle('50000000-0000-0000-0000-000000000009', 0, 0, '{}')$$,
  '42501', null, 'or record one');
set local role anon;
select throws_ok(
  $$select money.delete_scan('ca000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'and nobody can without signing in');

set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is(
  money.delete_scan('ca000000-0000-0000-0000-000000000001'), 'saved', 'either of the two can delete it');
select is(
  money.friend_balance('f0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333'),
  0::bigint, 'and with it what was owed');
select is((select count(*) from money.scan_items where not is_deleted), 0::bigint, 'and its items');
select is(
  money.delete_scan('ca000000-0000-0000-0000-000000000001'), 'not-found', 'once');
select is(
  money.save_scan(
    pg_temp.scan('11111111-1111-1111-1111-111111111111', null, 'Again'), '[]', null, null, '[]'),
  'not-found', 'and it does not come back when it is sent again');

-- A receipt that first went in as a plain bill of the two of you.
insert into money.shared_expenses
  (id, household_id, spent_on, description, amount_cents, paid_by, other_owes_cents)
values ('a0000000-0000-0000-0000-000000000011', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02',
  'Cake', 2000, '11111111-1111-1111-1111-111111111111', 1000);
insert into money.split_items (household_id, expense_id, name, amount_cents, for_whom)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a0000000-0000-0000-0000-000000000011', 'Cake', 2000,
  'both');
select is(
  money.save_scan(
    pg_temp.scan('11111111-1111-1111-1111-111111111111', null, 'Cake')
      || '{"id": "a0000000-0000-0000-0000-000000000011"}',
    jsonb_build_array(pg_temp.item(7, 'Cake', 2000, '11111111-1111-1111-1111-111111111111',
      '33333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-000000000001')),
    pg_temp.expense(1333, 667) || '{"id": "a0000000-0000-0000-0000-000000000011"}', null, '[]'),
  'saved', 'a plain bill becomes the part of a scan when it is sent again with a friend');
select results_eq(
  $$select amount_cents, scan_id from money.shared_expenses
    where id = 'a0000000-0000-0000-0000-000000000011'$$,
  $$values (1333::bigint, 'a0000000-0000-0000-0000-000000000011'::uuid)$$, 'and is not there twice');
select is(
  (select count(*) from money.split_items
   where expense_id = 'a0000000-0000-0000-0000-000000000011' and not is_deleted),
  0::bigint, 'with its items on the scan');

-- The same, when a friend turns out to have paid: nothing of it belongs in Us.
insert into money.shared_expenses
  (id, household_id, spent_on, description, amount_cents, paid_by, other_owes_cents)
values ('a0000000-0000-0000-0000-000000000012', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02',
  'Kopi', 600, '11111111-1111-1111-1111-111111111111', 300);
insert into money.split_items (household_id, expense_id, name, amount_cents, for_whom)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a0000000-0000-0000-0000-000000000012', 'Kopi', 600,
  'both');
select is(
  money.save_scan(
    pg_temp.scan(null, 'f0000000-0000-0000-0000-000000000001', 'Kopi')
      || '{"id": "a0000000-0000-0000-0000-000000000012"}',
    jsonb_build_array(pg_temp.item(8, 'Kopi', 600, '11111111-1111-1111-1111-111111111111',
      '33333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-000000000001')),
    null, null, '[]'),
  'saved', 'a plain bill is saved again as a receipt that a friend paid');
select is(
  (select count(*) from money.shared_expenses
   where id = 'a0000000-0000-0000-0000-000000000012' and not is_deleted),
  0::bigint, 'and is not in Us as well');
select is(
  (select count(*) from money.split_items
   where expense_id = 'a0000000-0000-0000-0000-000000000012' and not is_deleted),
  0::bigint, 'nor its items');

-- The app from before this migration undoes a payment by marking its row, and nothing else.
update money.shared_expenses set settled_by = null, is_deleted = true;
insert into money.shared_expenses
  (id, household_id, spent_on, description, amount_cents, paid_by, other_owes_cents)
values ('a0000000-0000-0000-0000-000000000013', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02',
  'Power', 6000, '11111111-1111-1111-1111-111111111111', 3000);
insert into money.settlements (id, household_id, from_id, to_id, amount_cents, settled_on)
values ('50000000-0000-0000-0000-000000000013', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 3000,
  '2027-01-02');
update money.shared_expenses set settled_by = '50000000-0000-0000-0000-000000000013'
where id = 'a0000000-0000-0000-0000-000000000013';
update money.settlements set is_deleted = true where id = '50000000-0000-0000-0000-000000000013';
select is(
  (select settled_by from money.shared_expenses where id = 'a0000000-0000-0000-0000-000000000013'),
  null, 'which opens the bills it settled');
select * from finish();
rollback;
