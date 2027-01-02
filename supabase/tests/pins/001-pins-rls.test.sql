begin;
select plan(27);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'one@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'two@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into pins.places (id, household_id, section, kind, name, summary, country, city) values
    ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'eat', 'cafe', 'Ceres', 'Coffee', 'SG', 'Singapore'),
    ('b0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'eat', 'cafe', 'Aubette', 'Brunch', 'SG', 'Singapore')$$,
  'a member can add places');
select results_eq($$select distinct status from pins.places$$, $$values ('waiting')$$, 'which wait to be approved');
select lives_ok(
  $$insert into pins.links (household_id, place_id, url, platform, external_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'https://www.instagram.com/reel/abc/', 'instagram', 'abc'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000002', 'https://www.instagram.com/reel/abc/', 'instagram', 'abc')$$,
  'one reel can give two places');
select throws_ok(
  $$insert into pins.links (household_id, place_id, url, platform, external_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'https://www.instagram.com/reel/abc/?x=1', 'instagram', 'abc')$$,
  '23505', null, 'but is kept once on each');
select lives_ok(
  $$insert into pins.stills (id, household_id, place_id, path, position) values
    ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', '2027/a.jpg', 1)$$,
  'a member can add a still');
select lives_ok(
  $$update pins.places set cover_still_id = 'c0000000-0000-0000-0000-000000000001' where name = 'Ceres'$$,
  'and make it the cover');
select throws_ok(
  $$update pins.places set cover_still_id = 'c0000000-0000-0000-0000-000000000001' where name = 'Aubette'$$,
  '23503', null, 'never the cover of another place');
select throws_ok(
  $$update pins.places set latitude = 1.3 where name = 'Ceres'$$,
  '23514', null, 'half a location is refused');
select throws_ok(
  $$update pins.places set price_low_cents = 2000, price_high_cents = 1000 where name = 'Ceres'$$,
  '23514', null, 'a price range that runs backwards is refused');
select lives_ok(
  $$insert into pins.visits (id, household_id, place_id, visited_on) values
    ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', '2027-01-09')$$,
  'a member can log a visit');
select lives_ok(
  $$insert into pins.ratings (household_id, visit_id, half_stars) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 8)$$,
  'and rate it');
select throws_ok(
  $$insert into pins.ratings (household_id, visit_id, half_stars) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 9)$$,
  '23505', null, 'once');
select lives_ok(
  $$insert into pins.wants (household_id, place_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000002')$$,
  'and want to go');
select lives_ok(
  $$update pins.wants set is_deleted = true;
    insert into pins.wants (household_id, place_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000002')$$,
  'and want it again after taking it back');
select lives_ok(
  $$insert into pins.person_settings (household_id, country) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'KR')$$,
  'and keep settings');
select throws_ok($$delete from pins.places$$, '42501', null, 'nobody can hard delete a place');
select throws_ok($$delete from pins.visits$$, '42501', null, 'nobody can hard delete a visit');

-- The other person in the household.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from pins.places), 2, 'the other person sees the places');
select lives_ok($$update pins.places set status = 'approved' where name = 'Ceres'$$, 'and can approve one');
select results_eq($$select status from pins.places where name = 'Ceres'$$, $$values ('approved')$$, 'which sticks');
select results_eq($$select half_stars from pins.ratings$$, $$values (8::smallint)$$, 'sees a rating');
update pins.ratings set half_stars = 1;
select results_eq($$select half_stars from pins.ratings$$, $$values (8::smallint)$$, 'but cannot change it');
select throws_ok(
  $$insert into pins.ratings (household_id, owner_id, visit_id, half_stars) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'd0000000-0000-0000-0000-000000000001', 2)$$,
  '42501', null, 'or rate in the other’s name');
select is((select count(*)::int from pins.person_settings), 0, 'and never sees the other’s settings');

-- Someone else altogether.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is(
  (select count(*)::int from pins.places) + (select count(*)::int from pins.visits)
    + (select count(*)::int from pins.links) + (select count(*)::int from pins.ratings),
  0, 'an outsider sees nothing');
select throws_ok(
  $$insert into pins.places (household_id, section, kind, name, summary, country, city) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'eat', 'cafe', 'Planted', 'x', 'SG', 'Singapore')$$,
  '42501', null, 'or adds anything');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('pins-media', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/2027/x.jpg')$$,
  '42501', null, 'or a photo');

select * from finish();
rollback;
