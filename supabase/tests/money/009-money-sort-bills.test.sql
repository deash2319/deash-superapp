begin;
select plan(46);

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
    '11111111-1111-1111-1111-111111111111', 'Food'),
  ('c0000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'Gone');
update money.categories set is_deleted = true where id = 'c0000000-0000-0000-0000-000000000004';

-- Adding a bill ------------------------------------------------------------------------------------
select lives_ok(
  $$insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents) values
    ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2027-01-02', 'Ramen', 4200)$$,
  'a bill is saved without a category, with nothing set up to sort it');
select results_eq(
  $$select category_set_by, sort_tries::int, sort_tried_at from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  $$values (null::text, 0, null::timestamptz)$$, 'it then waits to be sorted');
insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents, category_id)
values ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '2027-01-02', 'Flights', 90000, 'c0000000-0000-0000-0000-000000000002');
select results_eq(
  $$select category_set_by, sort_tries::int from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000002'$$,
  $$values ('person', null::int)$$, 'one with a category has nothing to wait for');
select throws_ok(
  $$select * from money.take_bills_to_sort(10)$$, '42501', null, 'a person cannot start the sorting');
select throws_ok(
  $$select money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen', null)$$,
  '42501', null, 'nor file a bill as the sorting does');
select throws_ok(
  $$select money.has_bills_to_sort()$$, '42501', null, 'nor ask whether anything waits');

-- The call after the save --------------------------------------------------------------------------
reset role;
select has_trigger('money', 'shared_expenses', 'ask_to_sort', 'a new bill asks to be sorted');
select is(
  (select count(*)::int from net.http_request_queue where url like '%money-sort-bills'), 0,
  'which calls nothing while the address and the secret are not set');
select vault.create_secret('https://example.test', 'app_url');
select vault.create_secret('made-up', 'cron_secret');
set local role authenticated;
insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents) values
  ('e0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '2027-01-02', 'Taxi', 1840);
insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents, category_id)
values ('e0000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '2027-01-02', 'Hotel', 20000, 'c0000000-0000-0000-0000-000000000002');
update money.shared_expenses set amount_cents = 1900
where id = 'e0000000-0000-0000-0000-000000000003';
reset role;
select is(
  (select count(*)::int from net.http_request_queue
    where url = 'https://example.test/api/cron/money-sort-bills'), 1,
  'once they are, a new bill without a category calls the app once, and no other save does');

-- Anything that goes wrong there leaves the save alone.
create or replace function core.call_cron_route(route text) returns bigint
  language plpgsql security definer set search_path = ''
  as $$ begin raise exception 'the network is down'; end; $$;
set local role authenticated;
select lives_ok(
  $$insert into money.shared_expenses (id, household_id, spent_on, description, amount_cents) values
    ('e0000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '2027-01-02', 'Market', 2600)$$,
  'a call that fails never stops the save');
select is(
  (select count(*)::int from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000005'), 1, 'and the bill is there');

-- Taking what waits --------------------------------------------------------------------------------
reset role;
select ok(money.has_bills_to_sort(), 'there is something to sort');
set local role service_role;
select is((select count(*)::int from money.take_bills_to_sort(2)), 2, 'the job takes as many as it asks for');
select is((select count(*)::int from money.take_bills_to_sort(50)), 1, 'then the rest, and none twice');
select is((select count(*)::int from money.take_bills_to_sort(50)), 0, 'then there is nothing left');
reset role;
select ok(not money.has_bills_to_sort(), 'so the hourly check has nothing to call for');
select is(
  (select min(sort_tries)::int from money.shared_expenses where sort_tries is not null), 1,
  'each has been tried once');

update money.shared_expenses set sort_tried_at = now() - interval '1 hour' where sort_tries = 1;
select ok(money.has_bills_to_sort(), 'an hour later what was not sorted is tried again');
set local role service_role;
select is((select count(*)::int from money.take_bills_to_sort(50)), 3, 'all of it');
reset role;
update money.shared_expenses set sort_tried_at = now() - interval '1 hour' where sort_tries = 2;
set local role service_role;
select is((select count(*)::int from money.take_bills_to_sort(50)), 3, 'and a third time');
reset role;
update money.shared_expenses set sort_tried_at = now() - interval '1 hour' where sort_tries = 3;
select ok(not money.has_bills_to_sort(), 'never a fourth');

-- Filing -------------------------------------------------------------------------------------------
set local role service_role;
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen',
    'c0000000-0000-0000-0000-000000000099'), 'a bill never goes in another household''s category');
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen',
    'c0000000-0000-0000-0000-000000000003'), 'nor in a private one');
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen',
    'c0000000-0000-0000-0000-000000000004'), 'nor in a deleted one');
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen dinner',
    'c0000000-0000-0000-0000-000000000001'), 'nor when it says something else by now');
select ok(
  money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen',
    'c0000000-0000-0000-0000-000000000001'), 'it goes in one of Us');
select results_eq(
  $$select category_id::text, category_set_by, sort_tries::int, amount_cents, other_owes_cents
    from money.shared_expenses where id = 'e0000000-0000-0000-0000-000000000001'$$,
  $$values ('c0000000-0000-0000-0000-000000000001', 'auto', null::int, 4200::bigint, 0::bigint)$$,
  'which says so, and changes nothing anyone owes');
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen',
    'c0000000-0000-0000-0000-000000000002'), 'one that is sorted is not sorted again');
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000002', 'Flights',
    'c0000000-0000-0000-0000-000000000001'), 'nor is one that a person filed');
select ok(
  money.file_bill('e0000000-0000-0000-0000-000000000003', 'Taxi', null), 'unsure leaves it');
select results_eq(
  $$select category_id::text, category_set_by, sort_tries::int from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000003'$$,
  $$values (null::text, null::text, null::int)$$, 'needing a category, and not asked about again');

-- Another description is asked about again.
reset role;
set local role authenticated;
update money.shared_expenses set amount_cents = 2000
where id = 'e0000000-0000-0000-0000-000000000003';
select is(
  (select sort_tries::int from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000003'), null, 'another amount asks nothing again');
update money.shared_expenses set description = 'Taxi home'
where id = 'e0000000-0000-0000-0000-000000000003';
select is(
  (select sort_tries::int from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000003'), 0, 'another description does');
reset role;
set local role service_role;
select is((select count(*)::int from money.take_bills_to_sort(50)), 1, 'at once');

-- A person's word is the last ----------------------------------------------------------------------
reset role;
set local role authenticated;
update money.shared_expenses set description = 'Ramen for two'
where id = 'e0000000-0000-0000-0000-000000000001';
select is(
  (select category_set_by from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000001'), 'auto', 'another change leaves who filed it');
update money.shared_expenses set category_id = 'c0000000-0000-0000-0000-000000000002'
where id = 'e0000000-0000-0000-0000-000000000001';
select is(
  (select category_set_by from money.shared_expenses
    where id = 'e0000000-0000-0000-0000-000000000001'), 'person', 'a new category is the person''s');
update money.shared_expenses set category_id = null
where id in ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002');
reset role;
set local role service_role;
select ok(
  not money.file_bill('e0000000-0000-0000-0000-000000000001', 'Ramen for two',
    'c0000000-0000-0000-0000-000000000001'), 'one that a person cleared stays cleared');
select is((select count(*)::int from money.take_bills_to_sort(50)), 0, 'and is never taken');

-- What is remembered -------------------------------------------------------------------------------
reset role;
set local role authenticated;
select lives_ok(
  $$insert into money.shared_category_rules (household_id, match, category_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ramen', 'c0000000-0000-0000-0000-000000000001')$$,
  'a correction is remembered');
select throws_ok(
  $$insert into money.shared_category_rules (household_id, match, category_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ramen', 'c0000000-0000-0000-0000-000000000002')$$,
  '23505', null, 'once for the same words');
select throws_ok(
  $$insert into money.shared_category_rules (household_id, match, category_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'lunch', 'c0000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'never with a private category');
select throws_ok(
  $$delete from money.shared_category_rules$$, '42501', null, 'and never hard-deleted');
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
update money.shared_category_rules set category_id = 'c0000000-0000-0000-0000-000000000002'
where match = 'ramen';
select is(
  (select category_id::text from money.shared_category_rules where match = 'ramen'),
  'c0000000-0000-0000-0000-000000000002', 'the other person sees it and can change it');
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(
  (select count(*)::int from money.shared_category_rules), 0, 'nobody else sees it');
select throws_ok(
  $$insert into money.shared_category_rules (household_id, match, category_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'mine', 'c0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'or adds to it');
reset role;
select is(
  (select count(*)::int from cron.job where jobname = 'money-sort-bills'), 1,
  'the hourly check is scheduled');

select * from finish();
rollback;
