begin;
select plan(21);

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
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into money.categories (id, household_id, name) values
  ('c0000000-0000-0000-0000-000000000099', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'Food');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into money.categories (id, household_id, owner_id, name) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'Food'),
  ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'Travel'),
  ('c0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', 'Food');

-- Two levels ---------------------------------------------------------------------------------------
select lives_ok(
  $$insert into money.categories (id, household_id, parent_id, name, icon) values
    ('c0000000-0000-0000-0000-000000000011', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'c0000000-0000-0000-0000-000000000001', 'Ramen', '🍜')$$,
  'a small category goes in a big one');
select throws_ok(
  $$insert into money.categories (household_id, parent_id, name) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c0000000-0000-0000-0000-000000000011', 'Tonkotsu')$$,
  '23514', null, 'there is no third level');
select throws_ok(
  $$update money.categories set parent_id = 'c0000000-0000-0000-0000-000000000002'
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'nor by putting a big one with small ones in another');
select throws_ok(
  $$update money.categories set parent_id = id where id = 'c0000000-0000-0000-0000-000000000002'$$,
  '23514', null, 'nor in itself');
select throws_ok(
  $$insert into money.categories (household_id, parent_id, name) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c0000000-0000-0000-0000-000000000003', 'Ramen too')$$,
  '23514', null, 'a shared one is never in a private one');
select throws_ok(
  $$insert into money.categories (household_id, owner_id, parent_id, name) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'c0000000-0000-0000-0000-000000000001', 'Secret snacks')$$,
  '23514', null, 'nor a private one in a shared one');
select throws_ok(
  $$insert into money.categories (household_id, parent_id, name) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c0000000-0000-0000-0000-000000000099', 'Theirs')$$,
  '23514', null, 'nor in another household''s');
select throws_ok(
  $$update money.categories set monthly_budget_cents = 5000
    where id = 'c0000000-0000-0000-0000-000000000011'$$,
  '23514', null, 'the budget stays on the big one');
select throws_ok(
  $$update money.categories
    set split_person_id = '11111111-1111-1111-1111-111111111111', split_percent = 65
    where id = 'c0000000-0000-0000-0000-000000000011'$$,
  '23514', null, 'and so does the usual split');
select throws_ok(
  $$update money.categories set icon = '' where id = 'c0000000-0000-0000-0000-000000000011'$$,
  '23514', null, 'an icon is something or nothing');
select lives_ok(
  $$update money.categories set parent_id = 'c0000000-0000-0000-0000-000000000002'
    where id = 'c0000000-0000-0000-0000-000000000011'$$,
  'a small one can move to another big one');
select lives_ok(
  $$update money.categories set parent_id = null
    where id = 'c0000000-0000-0000-0000-000000000011'$$,
  'or become a big one');

select lives_ok(
  $$insert into money.categories (id, household_id, parent_id, name) values
    ('c0000000-0000-0000-0000-000000000021', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'Pets'),
    ('c0000000-0000-0000-0000-000000000022', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'c0000000-0000-0000-0000-000000000021', 'Vet')$$,
  'a big one and its small one can be added together');

-- Deleting -----------------------------------------------------------------------------------------
update money.categories set parent_id = 'c0000000-0000-0000-0000-000000000001'
where id = 'c0000000-0000-0000-0000-000000000011';
insert into money.shared_expenses
  (household_id, spent_on, description, amount_cents, category_id, other_owes_cents)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02', 'Supper', 4200,
  'c0000000-0000-0000-0000-000000000011', 2100);
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select lives_ok(
  $$update money.categories set is_deleted = true
    where id = 'c0000000-0000-0000-0000-000000000001'$$,
  'the app from before can still delete a big one');
select results_eq(
  $$select name, parent_id from money.categories
    where id = 'c0000000-0000-0000-0000-000000000011' and not is_deleted$$,
  $$values ('Ramen', null::uuid)$$, 'its small ones stay, as big ones');
select lives_ok(
  $$update money.shared_expenses set note = 'Late' where description = 'Supper'$$,
  'so the bills in them can still be changed');
select throws_ok(
  $$update money.categories set parent_id = 'c0000000-0000-0000-0000-000000000001'
    where id = 'c0000000-0000-0000-0000-000000000011'$$,
  '23514', null, 'and nothing goes in a deleted one');
select throws_ok($$delete from money.categories$$, '42501', null, 'none can be hard deleted');

-- The outsider, and nobody --------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select results_eq(
  $$select name from money.categories$$, array['Food'], 'the outsider sees only their own');
update money.categories set icon = '🍕' where id = 'c0000000-0000-0000-0000-000000000011';
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(
  (select icon from money.categories where id = 'c0000000-0000-0000-0000-000000000011'),
  '🍜', 'and cannot change these');
set local role anon;
select throws_ok($$select * from money.categories$$, '42501', null, 'nobody can without signing in');

select * from finish();
rollback;
