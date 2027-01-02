begin;
select plan(12);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'one@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

select is(
  (select split_part(setting, '=', 2) from pg_roles r, unnest(r.rolconfig) setting
    where r.rolname = 'authenticator' and setting like 'pgrst.db_pre_request=%'),
  'gate.limit_connectors', 'the Data API asks the gate first');

-- Our own sign-in goes anywhere, as before.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local request.method = 'GET';
set local request.headers = '{"accept-profile":"money"}';
select lives_ok($$select gate.limit_connectors()$$, 'our own sign-in reads any app');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('macros-photos', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/2027/a.jpg')$$,
  'and adds a photo to any app');

-- Claude, as the same person.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","client_id":"claude"}';
select throws_ok($$select gate.limit_connectors()$$, '42501', null, 'a connector cannot read Money');
set local request.headers = '{}';
select throws_ok($$select gate.limit_connectors()$$, '42501', null, 'or leave the schema out');
set local request.headers = '{"accept-profile":"pins"}';
select lives_ok($$select gate.limit_connectors()$$, 'but reads Places');
set local request.method = 'POST';
set local request.headers = '{"accept-profile":"pins","content-profile":"money"}';
select throws_ok($$select gate.limit_connectors()$$, '42501', null, 'cannot write to Money by naming both');
set local request.headers = '{"content-profile":"pins"}';
select lives_ok($$select gate.limit_connectors()$$, 'but writes to Places');
select is((select count(*)::int from storage.objects), 0, 'sees no other app’s photos');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('macros-photos', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/2027/b.jpg')$$,
  '42501', null, 'or adds one');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('pins-media', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/2027/c.jpg')$$,
  'but adds one to Places');

-- The guest page's visitors are nobody, and must still get through.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select lives_ok($$select gate.limit_connectors()$$, 'a visitor who is not signed in gets through');

select * from finish();
rollback;
