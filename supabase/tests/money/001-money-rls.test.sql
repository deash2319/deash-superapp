begin;
select plan(33);

-- Fixtures: Deon and Ash share a household; the outsider does not.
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
     where n.nspname = 'money' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every money table has row level security');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'money' and c.relkind = 'r'
       and not exists (select 1 from pg_attribute a
                       where a.attrelid = c.oid and a.attname = 'is_deleted') $$,
  'every money table can be soft deleted');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'money' and c.relkind = 'r'
       and has_table_privilege('authenticated', c.oid, 'DELETE') $$,
  'authenticated cannot delete from any money table');

-- Deon
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into money.categories (id, household_id, owner_id, name) values
      ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'Groceries'),
      ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        '11111111-1111-1111-1111-111111111111', 'Shopping')$$,
  'a member can add a shared category and a private one of their own');
select throws_ok(
  $$insert into money.categories (household_id, owner_id, name) values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'Gifts')$$,
  '42501', null, 'nobody can add a private category for someone else');
select throws_ok(
  $$insert into money.categories (household_id, owner_id, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'groceries')$$,
  '23505', null, 'shared category names are unique, ignoring case');
select throws_ok(
  $$update money.categories set owner_id = '11111111-1111-1111-1111-111111111111'
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'a shared category cannot be taken private');

select lives_ok(
  $$insert into money.transactions
      (id, household_id, spent_on, description, amount_cents, category_id, source, source_ref)
    values ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2026-11-03', 'UNIQLO ION', 5990, 'c0000000-0000-0000-0000-000000000002',
      'statement', '2026-11-03|5990|uniqlo ion|0')$$,
  'a member can add their own spending in their own category');
select throws_ok(
  $$insert into money.transactions (household_id, owner_id, spent_on, description, amount_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      '2026-11-03', 'Grab', 1420)$$,
  '42501', null, 'nobody can add spending for someone else');
select throws_ok(
  $$insert into money.transactions
      (household_id, spent_on, description, amount_cents, category_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-03', 'FairPrice', 3855,
      'c0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'private spending cannot sit in a shared category');
select throws_ok(
  $$insert into money.transactions (household_id, spent_on, description, amount_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-03', 'Refund', -500)$$,
  '23514', null, 'amounts are positive; a refund is a kind');
select throws_ok(
  $$insert into money.transactions
      (household_id, spent_on, description, amount_cents, source, source_ref)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-03', 'UNIQLO ION', 5990,
      'statement', '2026-11-03|5990|uniqlo ion|0')$$,
  '23505', null, 'a statement line uploaded twice is added once');
select lives_ok(
  $$update money.transactions set is_deleted = true, deleted_at = now(),
      deleted_by = '11111111-1111-1111-1111-111111111111'
    where id = 'd0000000-0000-0000-0000-000000000001'$$,
  'a member can soft delete their own spending');
select lives_ok(
  $$insert into money.transactions
      (id, household_id, spent_on, description, amount_cents, source, source_ref)
    values ('d0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2026-11-03', 'UNIQLO ION', 5990, 'statement', '2026-11-03|5990|uniqlo ion|0')$$,
  'a soft-deleted line no longer blocks the same line');

select lives_ok(
  $$insert into money.merchant_rules (household_id, match, category_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'uniqlo',
      'c0000000-0000-0000-0000-000000000002')$$,
  'a member can add a merchant rule for their own category');
select throws_ok(
  $$insert into money.merchant_rules (household_id, match, category_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Uniqlo',
      'c0000000-0000-0000-0000-000000000002')$$,
  '23514', null, 'merchant rules match in lower case');

select lives_ok(
  $$insert into money.shared_expenses
      (id, household_id, spent_on, description, amount_cents, category_id, paid_by, other_owes_cents)
    values ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2026-11-05', 'Sheng Siong', 4200, 'c0000000-0000-0000-0000-000000000001',
      '33333333-3333-3333-3333-333333333333', 2100)$$,
  'a member can add shared spending that the other person paid');
select throws_ok(
  $$insert into money.shared_expenses
      (household_id, spent_on, description, amount_cents, other_owes_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-05', 'Dinner', 4000, 4001)$$,
  '23514', null, 'nobody owes more than the bill');
select throws_ok(
  $$insert into money.shared_expenses (household_id, spent_on, description, amount_cents, paid_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-05', 'Dinner', 4000,
      '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'the payer must be in the household');
select throws_ok(
  $$insert into money.shared_expenses
      (household_id, spent_on, description, amount_cents, category_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-05', 'Dinner', 4000,
      'c0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'shared spending cannot sit in a private category');
select lives_ok(
  $$insert into money.split_items (household_id, expense_id, name, amount_cents, for_whom)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001',
      'Chilli crab', 6800, 'both')$$,
  'a member can keep the lines of a split receipt');

select lives_ok(
  $$insert into money.settlements (household_id, from_id, to_id, amount_cents, settled_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      '11111111-1111-1111-1111-111111111111', 2100, '2026-11-30')$$,
  'a member can record that one of us paid the other back');
select throws_ok(
  $$insert into money.settlements (household_id, from_id, to_id, amount_cents, settled_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      '22222222-2222-2222-2222-222222222222', 2100, '2026-11-30')$$,
  '42501', null, 'nobody can settle up with someone outside the household');

select lives_ok(
  $$insert into money.pots (id, household_id, name, target_cents, target_on)
    values ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'Wedding', 2000000, '2027-11-27')$$,
  'a member can start a savings pot');
select lives_ok(
  $$insert into money.pot_contributions (household_id, pot_id, amount_cents, added_on)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000001',
      50000, '2026-11-01')$$,
  'a member can add to a pot');
select throws_ok($$delete from money.transactions$$, '42501', null,
  'nobody can hard delete spending');

-- Ash: sees what is shared, never Deon's own spending, rules or categories.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is_empty($$select * from money.transactions$$, 'the partner cannot see private spending');
select is_empty($$select * from money.merchant_rules$$, 'the partner cannot see private rules');
select results_eq($$select name from money.categories$$, $$values ('Groceries'::text)$$,
  'the partner sees shared categories only');
select results_eq($$select description from money.shared_expenses$$, $$values ('Sheng Siong'::text)$$,
  'the partner sees shared spending');
select throws_ok(
  $$insert into money.transactions (household_id, owner_id, spent_on, description, amount_cents)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      '2026-11-03', 'Planted', 100)$$,
  '42501', null, 'the partner cannot write into private spending');
update money.transactions set description = 'changed by the partner';

-- Deon again: the partner's update above reached nothing.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select results_eq(
  $$select description from money.transactions where not is_deleted$$, $$values ('UNIQLO ION'::text)$$,
  'the partner cannot change private spending');

-- The outsider sees nothing at all.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty(
  $$select id from money.categories union all select id from money.shared_expenses
    union all select id from money.settlements union all select id from money.pots
    union all select id from money.pot_contributions union all select id from money.split_items$$,
  'an outsider sees nothing shared');

select * from finish();
rollback;
