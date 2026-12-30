begin;
select plan(25);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'lifter@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'partner@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'stranger@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

prepare save_day(date, jsonb, jsonb) as
  select fitness.save_body_entry('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', $1, $2, $3);

-- Saving
select lives_ok(
  $$execute save_day('2026-12-01', '[{"part":"quads","side":"both","feeling":"good_sore"},
    {"part":"knee","side":"left","feeling":"hurts"}]',
    '[{"area":"knee","side":"left","level":"careful"}]')$$,
  'a check-in saves with its feelings and a new injury');
select is((select count(*)::int from fitness.body_feelings), 2, 'one row for each marked part');
select is((select started_on from fitness.injuries where area = 'knee'), '2026-12-01'::date,
  'the injury starts on the day of the entry');
select lives_ok($$execute save_day('2026-12-02', '[]', '[]')$$, 'all normal is an entry too');
select is((select count(*)::int from fitness.body_entries), 2, 'a day has one entry');

-- Saving again
select lives_ok(
  $$execute save_day('2026-12-01', '[{"part":"quads","side":"left","feeling":"too_sore"},
    {"part":"knee","side":"left","feeling":"hurts"}]',
    '[{"area":"knee","side":"left","level":"careful"}]')$$,
  'a day can be saved again');
select is((select count(*)::int from fitness.body_entries), 2, 'which keeps one entry for the day');
select results_eq(
  $$select part, side, feeling from fitness.body_feelings where not is_deleted order by part$$,
  $$values ('knee', 'left', 'hurts'), ('quads', 'left', 'too_sore')$$,
  'with the new marks only');
select is((select count(*)::int from fitness.body_feelings where is_deleted), 1,
  'and the cleared one soft deleted');
select is((select count(*)::int from fitness.injuries where area = 'knee'), 1,
  'an injury already open is not added twice');

-- Refused
select throws_ok(
  $$execute save_day('2026-12-03', '[{"part":"quads","side":"both","feeling":"hurts"},
    {"part":"quads","side":"left","feeling":"good_sore"}]', '[]')$$,
  '22023', null, 'a part cannot be marked on both sides and on one');
select throws_ok(
  $$execute save_day('2026-12-03', '[{"part":"knee","side":"left","feeling":"good_sore"}]', '[]')$$,
  '23514', null, 'a joint can only hurt');
select throws_ok(
  $$execute save_day('2026-12-03', '[]', '[{"area":"nose","side":"left","level":"avoid"}]')$$,
  '23514', null, 'an injury needs a known area');
select is((select count(*)::int from fitness.body_entries where felt_on = '2026-12-03'), 0,
  'and nothing of a refused check-in is kept');
select throws_ok($$execute save_day(current_date + 5, '[]', '[]')$$, '22023', null,
  'a later day is refused');
select lives_ok(
  $$execute save_day('2026-12-04', '[{"part":"hamstrings","side":"right","feeling":"hurts"}]',
    '[{"area":"hamstrings","side":"right","level":"avoid"}]')$$,
  'a muscle can be injured');
select throws_ok($$delete from fitness.body_entries$$, '42501', null, 'nobody can delete an entry');
select throws_ok($$delete from fitness.body_feelings$$, '42501', null, 'or a feeling');

-- The other half of the household
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from fitness.body_entries), 0, 'a partner sees no entries');
select is((select count(*)::int from fitness.body_feelings), 0, 'or feelings');
select lives_ok($$execute save_day('2026-12-01', '[]', '[]')$$, 'and has a day of their own');
select throws_ok(
  $$insert into fitness.body_entries (household_id, owner_id, felt_on) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '2026-12-09')$$,
  '42501', null, 'but cannot write an entry as someone else');

-- A stranger
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$execute save_day('2026-12-01', '[]', '[]')$$, '42501', null,
  'a stranger cannot save into this household');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from fitness.body_entries), 3, 'and mine are untouched');

set local role anon;
select throws_ok($$execute save_day('2026-12-01', '[]', '[]')$$, '42501', null,
  'signed out, nothing can be saved');

select * from finish();
rollback;
