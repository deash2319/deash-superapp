begin;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'deon@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'ash@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333');
insert into money.cards (id, household_id, owner_id, created_by, name, bill_check_day) values
  ('ca000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Everyday', 15);

select is(
  (select schedule from cron.job where jobname = 'money-card-reminders'
     and command like '%core.call_cron_route(''/api/cron/money-card-reminders'')%'),
  '0,30 * * * *', 'the card reminders are looked at every half hour');

-- The scheduled sender records a reminder to each of you for the same check.
insert into money.card_reminder_sends (household_id, user_id, card_id, kind, period, round, for_date)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
   'ca000000-0000-0000-0000-000000000001', 'bill', '2027-03', 0, '2027-03-15'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
   'ca000000-0000-0000-0000-000000000001', 'bill', '2027-03', 0, '2027-03-15');

select throws_ok(
  $$insert into money.card_reminder_sends (household_id, user_id, card_id, kind, period, round, for_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'ca000000-0000-0000-0000-000000000001', 'bill', '2027-03', 0, '2027-03-15')$$,
  '23505', null, 'a person gets each reminder once');
select lives_ok(
  $$insert into money.card_reminder_sends (household_id, user_id, card_id, kind, period, round, for_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'ca000000-0000-0000-0000-000000000001', 'bill', '2027-03', 3, '2027-03-18')$$,
  'the reminder 3 days later is counted apart');
select throws_ok(
  $$insert into money.card_reminder_sends (household_id, user_id, card_id, kind, period, round, for_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'ca000000-0000-0000-0000-000000000001', 'bill', '2027-03', 1, '2027-03-16')$$,
  '23514', null, 'only the two rounds exist');
select throws_ok(
  $$insert into money.card_reminder_sends (household_id, user_id, card_id, kind, period, round, for_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
      'ca000000-0000-0000-0000-000000000009', 'bill', '2027-03', 0, '2027-03-15')$$,
  '23503', null, 'a reminder is for a real card in the household');

set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is((select count(*)::int from money.card_reminder_sends), 1, 'a person sees only what was sent to them');
select throws_ok(
  $$insert into money.card_reminder_sends (household_id, user_id, card_id, kind, period, round, for_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
      'ca000000-0000-0000-0000-000000000001', 'fee', '2027', 0, '2027-03-15')$$,
  '42501', null, 'only the scheduled sender records a send');
select throws_ok(
  $$update money.card_reminder_sends set is_deleted = true$$,
  '42501', null, 'nobody signed in changes a send');
select throws_ok(
  $$delete from money.card_reminder_sends$$,
  '42501', null, 'nobody deletes a send');

select * from finish();
rollback;
