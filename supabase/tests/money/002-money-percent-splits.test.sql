begin;
select plan(23);

-- Fixtures: Deon and Ash share a household; the outsider does not.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'deon@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'ash@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'outsider@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');

-- Deon
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into money.categories (id, household_id, owner_id, name, split_person_id, split_percent)
    values ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null,
      'Home', '11111111-1111-1111-1111-111111111111', 65)$$,
  'a shared category can say who usually covers how much');
select lives_ok(
  $$insert into money.categories (id, household_id, owner_id, name)
    values ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null,
      'Groceries')$$,
  'a category without a usual split still works, as the app before this change adds it');
select throws_ok(
  $$insert into money.categories (household_id, owner_id, name, split_person_id, split_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'Shopping', '11111111-1111-1111-1111-111111111111', 65)$$,
  '23514', null, 'a private category has nobody to split with');
select throws_ok(
  $$update money.categories set split_percent = null
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'a split needs both the person and the percentage');
select throws_ok(
  $$update money.categories set split_percent = 100.01
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'nobody covers more than 100%');
select throws_ok(
  $$update money.categories set split_percent = -1
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'nobody covers less than 0%');
select throws_ok(
  $$update money.categories set split_person_id = '22222222-2222-2222-2222-222222222222'
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'the split cannot name someone outside the household');
select throws_ok(
  $$insert into money.categories (household_id, owner_id, name, split_person_id, split_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'Travel',
      '22222222-2222-2222-2222-222222222222', 65)$$,
  '42501', null, 'nor can a new category');

select lives_ok(
  $$insert into money.shared_expenses
      (id, household_id, spent_on, description, amount_cents, category_id, paid_by,
        other_owes_cents, other_owes_percent)
    values ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2026-12-01', 'Mortgage', 200000, 'c0000000-0000-0000-0000-000000000001',
      '11111111-1111-1111-1111-111111111111', 70000, 35)$$,
  'a bill keeps the percentage it was split by');
select lives_ok(
  $$insert into money.shared_expenses
      (household_id, spent_on, description, amount_cents, paid_by, other_owes_cents,
        other_owes_percent)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'Odd cents', 1001,
        '33333333-3333-3333-3333-333333333333', 650, 65),
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'A third', 999,
        '33333333-3333-3333-3333-333333333333', 332, 33.33),
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'One cent', 1,
        '33333333-3333-3333-3333-333333333333', 0, 50),
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'Nothing', 7000,
        '33333333-3333-3333-3333-333333333333', 0, 0),
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'All of it', 7000,
        '33333333-3333-3333-3333-333333333333', 7000, 100)$$,
  'odd cents, 0% and 100% follow the same rounding as the app');
select throws_ok(
  $$insert into money.shared_expenses
      (household_id, spent_on, description, amount_cents, paid_by, other_owes_cents,
        other_owes_percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'Rounded up', 1001,
      '33333333-3333-3333-3333-333333333333', 651, 65)$$,
  '23514', null, 'the cents owed cannot disagree with the percentage');
select throws_ok(
  $$update money.shared_expenses set amount_cents = 300000
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'nor can a changed amount leave the old cents behind');
select lives_ok(
  $$update money.shared_expenses
    set paid_by = '33333333-3333-3333-3333-333333333333', other_owes_cents = 130000,
      other_owes_percent = 65
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'the other person can turn out to have paid');
select lives_ok(
  $$update money.shared_expenses
    set other_owes_cents = 12345, other_owes_percent = null
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'a set amount needs no percentage');
select lives_ok(
  $$update money.categories set split_percent = 80
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  'the usual split can change');
select results_eq(
  $$select other_owes_cents from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  $$values (12345::bigint)$$, 'and bills already logged stay as they were');
select lives_ok(
  $$update money.categories set is_deleted = true, deleted_at = now()
    where id = 'c0000000-0000-0000-0000-000000000002'$$,
  'a category can still be soft deleted');

-- Ash sees and changes the shared split too.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select results_eq(
  $$select split_person_id, split_percent from money.categories where name = 'Home'$$,
  $$values ('11111111-1111-1111-1111-111111111111'::uuid, 80.00::numeric)$$,
  'the partner sees whose percentage it is');
select lives_ok(
  $$update money.categories
    set split_person_id = '33333333-3333-3333-3333-333333333333', split_percent = 35
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  'the partner can change it');

-- The outsider reaches nothing.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select id from money.categories$$, 'an outsider sees no categories');
update money.categories set split_percent = 1;
reset role;
select results_eq(
  $$select split_percent from money.categories
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  $$values (35.00::numeric)$$, 'and changes none');

select has_column('money', 'categories', 'split_percent', 'categories have a usual split');
select col_is_null('money', 'shared_expenses', 'other_owes_percent',
  'the percentage of a bill is optional');

select * from finish();
rollback;
