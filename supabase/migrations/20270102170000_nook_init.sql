-- Nook: each person's own library of books, which the other person can look at (Deon, 2 Jan 2027).
-- Everyone in the household reads every row; only the owner adds, changes or removes one. A rating
-- or a note can be hidden, and then only its owner can read it. Additive only: a new schema.
-- DECISION: the owner writes, the household reads, hidden rows stop at the database — ADR-0032
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003

create schema nook;
grant usage on schema nook to authenticated, service_role;

create table nook.books (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  title text not null check (char_length(title) between 1 and 200),
  author text check (char_length(author) between 1 and 200),
  -- Nobody has to know how long a book is; without it there is no bar and no last page.
  pages integer check (pages between 1 and 20000),
  genre text check (char_length(genre) between 1 and 40),
  format text not null default 'paper' check (format in ('kobo', 'paper')),
  shelf text not null default 'want' check (shelf in ('want', 'reading', 'finished', 'stopped')),
  -- How far the owner is. Chapters are counted beside pages: one never moves the other.
  page integer not null default 0 check (page between 0 and 20000),
  chapter integer not null default 0 check (chapter between 0 and 1000),
  started_on date,
  finished_on date,
  tags text[] not null default '{}'
    check (cardinality(tags) <= 20 and array_position(tags, null) is null),
  -- Our own copy in the `nook-covers` bucket, as `<yyyy>/<file>.jpg` in the household's folder.
  cover_path text check (cover_path ~ '^[0-9]{4}/[a-z0-9-]+\.jpg$'),
  -- Or a cover Google shows, which its terms don't let us keep a copy of.
  cover_url text check (char_length(cover_url) <= 500 and cover_url ~ '^https://books\.google\.com/[^\s]+$'),
  -- Read from the cover when it is picked, for the spine and the book's page.
  cover_colour text check (cover_colour ~ '^#[0-9a-f]{6}$'),
  cover_ink text check (cover_ink ~ '^#[0-9a-f]{6}$'),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  -- Lets every other table point at a book of the same owner, and no one else's.
  constraint books_owner_key unique (id, owner_id, household_id),
  constraint books_page_fits check (pages is null or page <= pages),
  constraint books_one_cover check (cover_path is null or cover_url is null),
  constraint books_finished_has_day check (shelf <> 'finished' or finished_on is not null)
);
create index books_household_idx on nook.books (household_id) where not is_deleted;

-- A table of its own because row-level security cannot hide one column of a book.
create table nook.reviews (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  book_id uuid not null,
  -- Half stars: 1 is half a star, 10 is five.
  half_stars smallint check (half_stars between 1 and 10),
  line text check (char_length(line) between 1 and 500),
  is_hidden boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (book_id, owner_id, household_id) references nook.books (id, owner_id, household_id)
);
create unique index reviews_live_key on nook.reviews (book_id) where not is_deleted;

create table nook.notes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  book_id uuid not null,
  about text not null check (about in ('book', 'chapter', 'line')),
  chapter integer check (chapter between 1 and 1000),
  page integer check (page between 1 and 20000),
  quote text check (char_length(quote) between 1 and 2000),
  body text check (char_length(body) between 1 and 4000),
  is_hidden boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (book_id, owner_id, household_id) references nook.books (id, owner_id, household_id),
  constraint notes_say_something check (quote is not null or body is not null),
  constraint notes_chapter_known check (about <> 'chapter' or chapter is not null)
);
create index notes_book_idx on nook.notes (book_id) where not is_deleted;

create table nook.lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  name text not null check (char_length(name) between 1 and 60),
  -- The name of a colour, not its value: the theme decides how it looks in light and dark.
  colour text not null check (char_length(colour) between 1 and 20),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint lists_owner_key unique (id, owner_id, household_id)
);

create table nook.list_books (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  list_id uuid not null,
  book_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (list_id, owner_id, household_id) references nook.lists (id, owner_id, household_id),
  foreign key (book_id, owner_id, household_id) references nook.books (id, owner_id, household_id)
);
create unique index list_books_live_key on nook.list_books (list_id, book_id) where not is_deleted;

-- One row per day read, for the streak. The day is the phone's, so reading past midnight counts
-- for the day on its clock.
create table nook.reading_days (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  read_on date not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index reading_days_live_key
  on nook.reading_days (owner_id, read_on) where not is_deleted;

create table nook.goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  year smallint not null check (year between 2000 and 2200),
  books smallint not null check (books between 1 and 999),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index goals_live_key on nook.goals (owner_id, year) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array[
    'books', 'reviews', 'notes', 'lists', 'list_books', 'reading_days', 'goals'
  ] loop
    execute format(
      'create trigger touch_updated_at before update on nook.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table nook.%I enable row level security', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on nook.%I to authenticated', t);
    execute format('grant all on nook.%I to service_role', t);
    -- Only the owner writes, and never in someone else's name.
    execute format(
      'create policy owner_insert on nook.%I for insert to authenticated
         with check (
           owner_id = (select auth.uid())
           and created_by = (select auth.uid())
           and core.is_household_member(household_id))', t);
    execute format(
      'create policy owner_update on nook.%I for update to authenticated
         using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
         with check (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
  end loop;

  foreach t in array array['books', 'lists', 'list_books', 'reading_days', 'goals'] loop
    execute format(
      'create policy members_select on nook.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
  end loop;

  -- What is hidden, or was written and then removed, is its owner's business alone.
  foreach t in array array['reviews', 'notes'] loop
    execute format(
      'create policy shown_select on nook.%I for select to authenticated
         using (
           core.is_household_member(household_id)
           and (owner_id = (select auth.uid()) or (not is_hidden and not is_deleted)))', t);
  end loop;
end;
$$;

comment on table nook.reviews is
  'A rating and a line about a book. Hidden ones are readable by their owner alone (ADR-0032).';
comment on table nook.notes is
  'Notes on a book, a chapter or a line. Hidden ones are readable by their owner alone (ADR-0032).';

-- Private bucket for covers, as 01-architecture names it. The first folder of each path is the
-- household, which decides access. No update or delete policy: a cover is written once.
insert into storage.buckets (id, name, public) values ('nook-covers', 'nook-covers', false);

create policy nook_covers_select on storage.objects for select to authenticated
  using (
    bucket_id = 'nook-covers'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
create policy nook_covers_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nook-covers'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
