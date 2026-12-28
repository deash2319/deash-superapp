begin;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'wearer@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');
insert into aligner.treatments (id, household_id, wearer_id, started_at, tray_started_at)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111', now() - interval '30 days', now() - interval '2 days');

select is(
  (select count(*)::int from cron.job where jobname = 'aligner-reminders'
     and command like '%core.call_cron_route(''/api/cron/aligner-reminders'')%'),
  1, 'the database checks for due reminders on a schedule');
select is(
  (select schedule from cron.job where jobname = 'aligner-reminders'),
  '* * * * *', 'the check runs every minute');

select is(aligner.has_due_reminder(), false, 'nothing is due with no breaks');

insert into aligner.out_breaks (id, household_id, treatment_id, started_at)
  values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '20 minutes');
select is(aligner.has_due_reminder(), false, 'nothing is due before 30 minutes');

update aligner.out_breaks set started_at = now() - interval '35 minutes';
select is(aligner.has_due_reminder(), true, 'the 30-minute reminder is due');

update aligner.out_breaks set reminded_30_at = now();
select is(aligner.has_due_reminder(), false, 'a sent 30-minute reminder is not due again');

update aligner.out_breaks set started_at = now() - interval '65 minutes';
select is(aligner.has_due_reminder(), true, 'the 60-minute reminder is due');

update aligner.out_breaks set reminded_60_at = now();
select is(aligner.has_due_reminder(), false, 'after the 60-minute reminder nothing more is due');

update aligner.out_breaks
  set reminded_30_at = null, reminded_60_at = null, started_at = now() - interval '4 hours';
select is(aligner.has_due_reminder(), false, 'a break open for hours is skipped');

update aligner.out_breaks set started_at = now() - interval '40 minutes', ended_at = now();
select is(aligner.has_due_reminder(), false, 'a finished break needs no reminder');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$select aligner.has_due_reminder()$$, '42501', null,
  'only the database runs the check');

select * from finish();
rollback;
