begin;
select plan(9);

insert into core.households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Home');
insert into wedding.settings (household_id, wedding_date) values ('10000000-0000-0000-0000-000000000001', '2027-11-27');

select ok(not has_function_privilege('anon', 'wedding.seed_test_guests(uuid)', 'EXECUTE')
          and not has_function_privilege('authenticated', 'wedding.seed_test_guests(uuid)', 'EXECUTE'),
  'only the database owner can seed test guests');

select wedding.seed_test_guests();
select wedding.seed_test_guests();
select is((select count(*) from wedding.guests where source = 'test' and not is_deleted), 6::bigint,
  'seed twice creates each guest once');
select is((select count(*) from wedding.guest_placeholders where source = 'test' and not is_deleted), 18::bigint,
  'each test guest has personal, greeting and how_we_know placeholders');
select is((select count(*) from wedding.story_moments where source = 'test' and not is_deleted), 2::bigint,
  'seed twice creates each story moment once');
select is(
  (select string_agg(c.name, ', ' order by c.position) from wedding.guest_categories gc
   join wedding.categories c on c.id = gc.category_id join wedding.guests g on g.id = gc.guest_id
   where g.code = 'TestClose1' and not gc.is_deleted),
  'SAICO (test), Best man (test)', 'Sam is in SAICO and is best man');
select is((select reply_by from wedding.settings), '2027-03-31'::date, 'the reply-by date is set when empty');

set local role anon;
select isnt(wedding_public.open_session('testfriend1', 'seed-test'), null, 'a test code opens the page');
reset role;

select wedding.turn_off_test_guests();
select is((select count(*) from wedding.guests where source = 'test' and not is_deleted), 0::bigint,
  '--off soft-deletes every test row');
set local role anon;
select is(wedding_public.open_session('TestFriend1', 'seed-test-2'), null, 'a turned-off code opens nothing');
reset role;

select * from finish();
rollback;
