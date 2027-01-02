begin;
select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'two@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents) values
    ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2027-01-02', 'Ramen', 4200)$$,
  'a bill in SGD is saved as before');
select is(
  (select is_estimate from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000001'), false, 'and is no estimate');
select lives_ok(
  $$insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents,
      other_owes_cents, original_currency, original_amount, original_rate, is_estimate) values
    ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2027-01-02', 'Ramen in Shibuya', 2750, 1375, 'JPY', 3200, 116.36, true)$$,
  'one in yen keeps what was paid, the rate and that it is an estimate');
select is(
  money.us_balance('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  1375::bigint, 'the balance is made of SGD alone');
select lives_ok(
  $$insert into money.shared_expenses (household_id, spent_on, description, amount_cents,
      original_currency, original_amount) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02', 'Pho', 480, 'VND', 90000)$$,
  'without a rate the SGD is what someone typed');
select throws_ok(
  $$update money.shared_expenses set original_amount = null
    where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null,
  'a currency always has its amount');
select throws_ok(
  $$update money.shared_expenses set original_currency = 'SGD'
    where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, 'SGD is not overseas');
select throws_ok(
  $$update money.shared_expenses set original_rate = null
    where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null,
  'an estimate says what rate it is from');
select throws_ok(
  $$update money.shared_expenses set is_estimate = true
    where id = 'e0000000-0000-0000-0000-000000000001'$$, '23514', null,
  'a bill in SGD is never an estimate');
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
update money.shared_expenses set amount_cents = 2810, other_owes_cents = 1405, is_estimate = false
where id = 'e0000000-0000-0000-0000-000000000002';
select results_eq(
  $$select amount_cents, original_amount, is_estimate from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000002'$$,
  $$values (2810::bigint, 3200::bigint, false)$$,
  'the other person can put in what the card charged');

select * from finish();
rollback;
