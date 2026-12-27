begin;
select plan(30);

-- Fixtures: Deon and Ash share a household; the outsider does not.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'deon@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'ash@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222');

-- Deon
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into money.cards (id, household_id, name, issuer, last_four, reward_type,
      expiry_month, expiry_year, fee_check_month, fee_check_day, bill_check_day, terms_url)
    values ('ca000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Everyday Cashback', 'Test Bank', '4242', 'cashback', 3, 2028, 2, 29, 31,
      'https://bank.example/terms')$$,
  'a member can add a card they hold');
select throws_ok(
  $$insert into money.cards (household_id, owner_id, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'Not mine')$$,
  '42501', null, 'nobody can add a card for someone else');
select throws_ok(
  $$insert into money.cards (household_id, name, last_four)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Long number', '4242424242424242')$$,
  '23514', null, 'only the last four digits fit, never the card number');
select throws_ok(
  $$insert into money.cards (household_id, name, expiry_month)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Half expiry', 3)$$,
  '23514', null, 'an expiry needs both its month and its year');
select throws_ok(
  $$insert into money.cards (household_id, name, fee_check_month, fee_check_day)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'No such day', 2, 30)$$,
  '23514', null, 'the fee check day must exist in its month');
select throws_ok(
  $$insert into money.cards (household_id, name, terms_url)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Plain link', 'http://bank.example/terms')$$,
  '23514', null, 'a terms link must be https');
select throws_ok(
  $$insert into money.cards (household_id, name, bill_check_day)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Day zero', 0)$$,
  '23514', null, 'a bill check day is 1 to 31');

select lives_ok(
  $$insert into money.card_mcc_rules (id, household_id, card_id, list, mcc_from, mcc_to, note)
    values ('ab000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'ca000000-0000-0000-0000-000000000001', 'earns', 5811, 5814, 'Dining')$$,
  'the holder can add codes to their card''s whitelist');
select throws_ok(
  $$insert into money.card_mcc_rules (household_id, card_id, list, mcc_from, mcc_to)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'earns', 5811, 5814)$$,
  '23505', null, 'the same codes go on the same list once');
select throws_ok(
  $$insert into money.card_mcc_rules (household_id, card_id, list, mcc_from, mcc_to)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'excluded', 6000, 5999)$$,
  '23514', null, 'a run of codes cannot go backwards');
select throws_ok(
  $$insert into money.card_mcc_rules (household_id, card_id, list, mcc_from, mcc_to)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'excluded', 9999, 10000)$$,
  '23514', null, 'codes have four digits');

select throws_ok(
  $$update money.cards set owner_id = '33333333-3333-3333-3333-333333333333'
    where id = 'ca000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'a card cannot be handed to someone else');

-- Ash
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is((select count(*) from money.cards)::int, 1, 'the other person sees the card');
select is((select count(*) from money.card_mcc_rules)::int, 1, 'and its MCC lists');
select is_empty(
  $$update money.cards set name = 'Renamed' where id = 'ca000000-0000-0000-0000-000000000001'
    returning 1$$,
  'only the holder can change a card');
select is_empty(
  $$update money.cards set is_deleted = true where id = 'ca000000-0000-0000-0000-000000000001'
    returning 1$$,
  'only the holder can remove a card');
select throws_ok(
  $$insert into money.card_mcc_rules (household_id, card_id, list, mcc_from, mcc_to)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'excluded', 9399, 9399)$$,
  '42501', null, 'only the holder can add to a card''s lists');
select is_empty(
  $$update money.card_mcc_rules set is_deleted = true
    where id = 'ab000000-0000-0000-0000-000000000001' returning 1$$,
  'only the holder can take codes off a card''s lists');

select lives_ok(
  $$insert into money.card_checks (id, household_id, card_id, kind, period)
    values ('cc000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'ca000000-0000-0000-0000-000000000001', 'bill', '2027-02')$$,
  'either of you can tick off a check on the other''s card');
select throws_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period, done_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'fee', '2027', '11111111-1111-1111-1111-111111111111')$$,
  '42501', null, 'a tick is in your own name');
select throws_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'fee', '2027-02')$$,
  '23514', null, 'an annual fee check is for a year');
select throws_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'bill', '2027-13')$$,
  '23514', null, 'a bill check is for a real month');
select throws_ok(
  $$update money.card_checks set period = '2027-03'
    where id = 'cc000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'a tick can only be undone, not moved to another month');

-- Deon again
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'bill', '2027-02')$$,
  '23505', null, 'a check already ticked off is not ticked twice');
select isnt_empty(
  $$update money.card_checks set is_deleted = true, deleted_at = now(),
      deleted_by = '11111111-1111-1111-1111-111111111111'
    where id = 'cc000000-0000-0000-0000-000000000001' returning 1$$,
  'either of you can undo a tick');
select lives_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'bill', '2027-02')$$,
  'an undone check can be ticked off again');
select lives_ok(
  $$update money.cards set is_deleted = true, deleted_at = now(),
      deleted_by = '11111111-1111-1111-1111-111111111111'
    where id = 'ca000000-0000-0000-0000-000000000001'$$,
  'the holder can remove their card');
select throws_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'fee', '2027')$$,
  '42501', null, 'nobody ticks a check on a removed card');

-- The outsider
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is(
  (select count(*) from money.cards)::int + (select count(*) from money.card_checks)::int
    + (select count(*) from money.card_mcc_rules)::int,
  0, 'someone outside the household sees no cards, lists or checks');
select throws_ok(
  $$insert into money.card_checks (household_id, card_id, kind, period)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ca000000-0000-0000-0000-000000000001',
      'expiry', '2028-03')$$,
  '42501', null, 'and cannot tick anything off');

select * from finish();
rollback;
