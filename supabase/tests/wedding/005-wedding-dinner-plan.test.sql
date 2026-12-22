begin;
select plan(6);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'planner@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into wedding.invites (id, household_id, name)
  values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sam');

select lives_ok(
  $$insert into wedding.guests (id, household_id, invite_id, name, attends_church, attends_dinner,
      dinner_undecided)
    values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Sam', true, false, true)$$,
  'a guest can be a dinner maybe');
select is(
  (select dinner_undecided from wedding.guests where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'),
  true, 'the maybe is kept');
select throws_ok(
  $$update wedding.guests set attends_dinner = true
    where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
  '23514', null, 'a guest in for dinner is no longer a maybe');
select lives_ok(
  $$update wedding.guests set attends_dinner = true, dinner_undecided = false
    where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
  'moving a maybe in clears the flag');

select lives_ok(
  $$insert into wedding.settings (household_id, dinner_pax_limit)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 180)$$,
  'a member can set the dinner limit');
select throws_ok(
  $$update wedding.settings set dinner_pax_limit = 0
    where household_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  '23514', null, 'the dinner limit is at least one');

select * from finish();
rollback;
