begin;
select plan(20);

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

select lives_ok(
  $$insert into money.split_presets (id, household_id, person_id, percent) values
    ('f0000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '11111111-1111-1111-1111-111111111111', 65)$$,
  'a member can add a stop');
select lives_ok(
  $$insert into money.split_presets (id, household_id, person_id, percent) values
    ('f0000000-0000-0000-0000-0000000000a2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      '33333333-3333-3333-3333-333333333333', 12.5)$$,
  'also one written for the other person');
select throws_ok(
  $$insert into money.split_presets (household_id, person_id, percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 50)$$,
  '42501', null, 'a stop names someone in the household');
select throws_ok(
  $$update money.split_presets set person_id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'and cannot be moved to someone outside it');
select throws_ok(
  $$insert into money.split_presets (household_id, person_id, percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 101)$$,
  '23514', null, 'nobody covers more than all of a bill');
select throws_ok(
  $$insert into money.split_presets (household_id, person_id, percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', -1)$$,
  '23514', null, 'or less than nothing');
select throws_ok(
  $$insert into money.split_presets (household_id, created_by, person_id, percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      '11111111-1111-1111-1111-111111111111', 40)$$,
  '42501', null, 'nobody adds a stop in someone else''s name');
select throws_ok(
  $$insert into money.split_presets (household_id, person_id, percent)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', '22222222-2222-2222-2222-222222222222', 50)$$,
  '42501', null, 'or in another household');
select throws_ok($$delete from money.split_presets$$, '42501', null, 'stops cannot be hard deleted');

-- The other member sees the same and can change it.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select results_eq(
  $$select percent from money.split_presets order by percent$$,
  $$values (12.50::numeric(5, 2)), (65.00::numeric(5, 2))$$, 'the partner sees every stop');
select lives_ok(
  $$insert into money.split_presets (household_id, person_id, percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 20)$$,
  'can add one');
select lives_ok(
  $$update money.split_presets set percent = 70
    where id = 'f0000000-0000-0000-0000-0000000000a1'$$, 'can change one');
select results_eq(
  $$select percent from money.split_presets where id = 'f0000000-0000-0000-0000-0000000000a1'$$,
  $$values (70.00::numeric(5, 2))$$, 'and it is kept');
select lives_ok(
  $$update money.split_presets set is_deleted = true, deleted_at = now(),
      deleted_by = '33333333-3333-3333-3333-333333333333'
    where id = 'f0000000-0000-0000-0000-0000000000a2'$$, 'can remove one');
select results_eq(
  $$select count(*) from money.split_presets where not is_deleted$$,
  $$values (2::bigint)$$, 'and it leaves the list');

-- The outsider sees and changes nothing.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select id from money.split_presets$$, 'an outsider sees no stops');
select throws_ok(
  $$insert into money.split_presets (household_id, person_id, percent)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 50)$$,
  '42501', null, 'and cannot add one');
update money.split_presets set percent = 1;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is_empty($$select id from money.split_presets where percent = 1$$, 'or change one');
select ok(
  (select bool_and(updated_at is not null and created_by is not null) from money.split_presets),
  'each says who added it and when it changed');

-- Someone who left the household sees nothing any more.
reset role;
update core.household_members set is_deleted = true
  where user_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is_empty($$select id from money.split_presets$$, 'a former member sees no stops');

select * from finish();
rollback;
