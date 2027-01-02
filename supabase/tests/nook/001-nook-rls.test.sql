begin;
select plan(37);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'partner@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'outsider@test.local');
insert into core.households (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Elsewhere');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333');

set local role authenticated;

-- The owner fills a library.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into nook.books (id, household_id, title, pages, shelf, page) values
    ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tidewater', 300, 'reading', 10)$$,
  'an owner can add a book');
select lives_ok(
  $$insert into nook.reviews (id, household_id, book_id, half_stars) values
    ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 7)$$,
  'an owner can rate it in half stars');
select lives_ok(
  $$insert into nook.notes (id, household_id, book_id, about, chapter, page, quote, body, is_hidden) values
    ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'book', null, null, null, 'For both of us', false),
    ('d0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'line', 2, 8, 'A line', null, true)$$,
  'an owner can add notes, one hidden');
select lives_ok(
  $$insert into nook.lists (id, household_id, name, colour) values
    ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Holiday', 'leaf')$$,
  'an owner can make a list');
select lives_ok(
  $$insert into nook.list_books (household_id, list_id, book_id) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001')$$,
  'an owner can put a book on a list');
select lives_ok(
  $$insert into nook.reading_days (household_id, read_on) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02')$$,
  'an owner can mark a day read');
select lives_ok(
  $$insert into nook.goals (household_id, year, books) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2027, 15)$$,
  'an owner can set a goal');

-- What the columns refuse.
select throws_ok(
  $$insert into nook.books (household_id, title, pages, page) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Short', 100, 101)$$,
  '23514', null, 'a page past the end is refused');
select throws_ok(
  $$insert into nook.books (household_id, title, shelf) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'When', 'finished')$$,
  '23514', null, 'a finished book needs its day');
select throws_ok(
  $$insert into nook.books (household_id, title, cover_url) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bad', 'https://example.com/a.jpg')$$,
  '23514', null, 'a cover can only be shown from Google');
select throws_ok(
  $$insert into nook.reviews (household_id, book_id, half_stars) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 4)$$,
  '23505', null, 'a book has one live review');
select throws_ok(
  $$insert into nook.notes (household_id, book_id, about) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'book')$$,
  '23514', null, 'an empty note is refused');
select throws_ok(
  $$insert into nook.notes (household_id, book_id, about, body) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'chapter', 'Which?')$$,
  '23514', null, 'a chapter note needs its chapter');
select throws_ok(
  $$insert into nook.reading_days (household_id, read_on) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-01-02')$$,
  '23505', null, 'a day counts once');
select throws_ok($$delete from nook.books$$, '42501', null, 'nobody can hard delete a book');
select throws_ok($$delete from nook.notes$$, '42501', null, 'nobody can hard delete a note');

-- The other person in the household looks.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq($$select title from nook.books$$, $$values ('Tidewater')$$, 'the partner sees the book');
select results_eq($$select half_stars from nook.reviews$$, $$values (7::smallint)$$, 'and a shared rating');
select results_eq($$select body from nook.notes$$, $$values ('For both of us')$$, 'and shared notes, never a hidden one');
select is((select count(*)::int from nook.lists), 1, 'and the lists');
select is((select count(*)::int from nook.list_books), 1, 'and what is on them');
select is((select count(*)::int from nook.reading_days), 1, 'and the days read');
select is((select count(*)::int from nook.goals), 1, 'and the goal');

update nook.books set title = 'Mine now';
select results_eq($$select title from nook.books$$, $$values ('Tidewater')$$, 'the partner cannot change a book');
update nook.notes set is_deleted = true;
select is((select count(*)::int from nook.notes), 1, 'or remove a note');
select throws_ok(
  $$insert into nook.books (household_id, owner_id, title) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Planted')$$,
  '42501', null, 'or add a book in the owner''s name');
select throws_ok(
  $$insert into nook.notes (household_id, book_id, about, body) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 'book', 'Hi')$$,
  '23503', null, 'or write on the owner''s book');

-- Hiding and removing.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from nook.notes), 2, 'the owner still sees both notes');
select lives_ok($$update nook.reviews set is_hidden = true$$, 'the owner can hide a rating');
select lives_ok($$update nook.notes set is_deleted = true, deleted_at = now()$$, 'the owner can soft delete notes');
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$select * from nook.reviews$$, 'the partner no longer sees the rating');
select is_empty($$select * from nook.notes$$, 'nor the removed notes');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update nook.reviews set is_deleted = true, deleted_at = now();
select lives_ok(
  $$insert into nook.reviews (household_id, book_id, half_stars) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b0000000-0000-0000-0000-000000000001', 9)$$,
  'a book can be rated again after a delete');
select throws_ok(
  $$update nook.books set household_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '42501', null, 'a book cannot move to another household');

-- Someone from another household.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is_empty($$select * from nook.books$$, 'an outsider sees no books');
select is_empty($$select * from nook.reading_days$$, 'nor anyone''s days');

reset role;
select is(
  (select public from storage.buckets where id = 'nook-covers'), false, 'the covers bucket is private');

select * from finish();
rollback;
