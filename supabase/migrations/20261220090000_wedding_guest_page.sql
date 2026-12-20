-- Wedding guest page, part 1: what was decided once per invite now belongs to each guest, and the
-- tables the guest page and the invite messages need.
-- DECISION: RSVP, check-back date, dietary needs, church and dinner are per guest; an invite is
--           shown as a group — ADR-0011 amendment, ADR-0018
-- DECISION: additive first — the invite's old columns stay until the planner has shipped on the
--           guest columns, then a later migration drops them (04-engineering-standards)
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003

-- Guests -----------------------------------------------------------------------------------------
alter table wedding.guests
  add column code text check (code ~ '^[A-Za-z0-9-]{4,40}$'),
  add column phone text check (char_length(phone) between 1 and 40),
  add column side text not null default 'both' check (side in ('deon', 'ash', 'both')),
  add column attends_church boolean not null default false,
  add column attends_dinner boolean not null default false,
  add column rsvp text not null default 'waiting' check (rsvp in ('waiting', 'yes', 'no', 'maybe')),
  add column check_back_on date,
  add column answered_at timestamptz,
  add column answered_by uuid,
  add column dietary text[] not null default '{}'
    check (dietary <@ array['vegetarian', 'vegan', 'halal', 'no_peanuts', 'gluten_free']::text[]),
  add column dietary_other text check (char_length(dietary_other) between 1 and 120),
  add column template_id uuid,
  add column message_sent_at timestamptz,
  add constraint guests_check_back_only_maybe check (check_back_on is null or rsvp = 'maybe'),
  add constraint guests_household_key unique (id, household_id);

-- A code is typed by people, so capitals and spaces don't matter (spaces are trimmed on entry).
create unique index guests_code_key on wedding.guests (lower(code))
  where not is_deleted and code is not null;
create index guests_answered_by_idx on wedding.guests (answered_by) where answered_by is not null;

alter table wedding.guests
  add constraint guests_answered_by_fkey
    foreign key (answered_by, household_id) references wedding.guests (id, household_id);

-- Copies what each invite decided onto its guests who haven't answered for themselves yet. Kept as a function so a test can run it again.
create function wedding.backfill_guests_from_invites() returns void
language sql set search_path = '' as $$
  update wedding.guests g
  set attends_church = i.attends_church,
      attends_dinner = i.attends_dinner,
      rsvp = i.rsvp,
      check_back_on = null,
      dietary = i.dietary,
      dietary_other = i.dietary_other
  from wedding.invites i
  where i.id = g.invite_id
    and g.answered_at is null;
$$;
revoke all on function wedding.backfill_guests_from_invites() from public, anon, authenticated;
select wedding.backfill_guests_from_invites();

-- Settings: the reply-by date and the address the guest page lives at (for message links).
alter table wedding.settings
  add column reply_by date,
  add column page_base_url text check (page_base_url ~ '^https://');

-- Message templates ------------------------------------------------------------------------------
-- A body with {{placeholders}}: {{name}}, {{code}}, {{link}} and {{reply_by}} come from the guest
-- and settings; any other key comes from the guest's placeholders.
create table wedding.templates (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 60),
  body text not null check (char_length(body) between 1 and 4000),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint templates_household_key unique (id, household_id)
);
create unique index templates_source_key
  on wedding.templates (household_id, source, source_ref) where not is_deleted;

alter table wedding.guests
  add constraint guests_template_fkey
    foreign key (template_id, household_id) references wedding.templates (id, household_id);

-- Categories: circles (SAICO, uni, family) and roles (best man), one list for filtering and seating.
create table wedding.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 60),
  kind text not null default 'circle' check (kind in ('circle', 'role')),
  template_id uuid,
  position integer not null default 0,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint categories_household_key unique (id, household_id),
  foreign key (template_id, household_id) references wedding.templates (id, household_id)
);
create unique index categories_name_key
  on wedding.categories (household_id, lower(name)) where not is_deleted;
create unique index categories_source_key
  on wedding.categories (household_id, source, source_ref) where not is_deleted;

create table wedding.guest_categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  guest_id uuid not null,
  category_id uuid not null,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (guest_id, household_id) references wedding.guests (id, household_id),
  foreign key (category_id, household_id) references wedding.categories (id, household_id)
);
create unique index guest_categories_pair_key
  on wedding.guest_categories (guest_id, category_id) where not is_deleted;
create index guest_categories_category_idx
  on wedding.guest_categories (category_id) where not is_deleted;

-- A guest's own words for each placeholder: the message's {{personal}}, the page's greeting and
-- "how we know you". One row per guest per key, so a template can have any number of them.
create table wedding.guest_placeholders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  guest_id uuid not null,
  key text not null check (key ~ '^[a-z_]{1,30}$'),
  value text not null check (char_length(value) between 1 and 2000),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (guest_id, household_id) references wedding.guests (id, household_id)
);
create unique index guest_placeholders_key
  on wedding.guest_placeholders (guest_id, key) where not is_deleted;

-- Every answer ever given, newest last. The latest also sits on the guest for fast reads.
create table wedding.rsvp_answers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  guest_id uuid not null,
  answered_by uuid,
  rsvp text not null check (rsvp in ('waiting', 'yes', 'no', 'maybe')),
  check_back_on date,
  dietary text[] not null default '{}',
  dietary_other text,
  answered_at timestamptz not null default now(),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (guest_id, household_id) references wedding.guests (id, household_id),
  foreign key (answered_by, household_id) references wedding.guests (id, household_id)
);
create index rsvp_answers_guest_idx on wedding.rsvp_answers (guest_id, answered_at);

-- Guest page ---------------------------------------------------------------------------------------
-- A session opened with a code. Only the hash of its token is kept.
create table wedding.guest_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  guest_id uuid not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (guest_id, household_id) references wedding.guests (id, household_id)
);

-- Every code tried on the guest page, for the wrong-code limit. Not household data: a wrong code
-- belongs to no household, so this table has only what the limit needs.
create table wedding.code_attempts (
  id uuid primary key default gen_random_uuid(),
  client_hash text not null,
  ok boolean not null,
  tried_at timestamptz not null default now()
);
create index code_attempts_client_idx on wedding.code_attempts (client_hash, tried_at);

create table wedding.visits (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  guest_id uuid not null,
  visited_at timestamptz not null default now(),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (guest_id, household_id) references wedding.guests (id, household_id)
);
create index visits_guest_idx on wedding.visits (guest_id, visited_at desc);

-- Songs for the dance floor: a link (preferred) or a title, with an artist if they know it.
create table wedding.songs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  guest_id uuid not null,
  url text check (url ~ '^https://' and char_length(url) <= 500),
  title text check (char_length(title) between 1 and 120),
  artist text check (char_length(artist) between 1 and 120),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (guest_id, household_id) references wedding.guests (id, household_id),
  constraint songs_link_or_title check (url is not null or title is not null)
);
create index songs_guest_idx on wedding.songs (guest_id) where not is_deleted;

-- Each part of the page: live, coming soon ("check back later") or hidden, and when it went live,
-- so a returning guest sees what's new.
create table wedding.page_sections (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  key text not null check (key in ('greeting', 'countdown', 'how_we_know', 'story', 'rsvp', 'songs',
                                   'dietary', 'location', 'wishes')),
  status text not null default 'hidden' check (status in ('live', 'coming_soon', 'hidden')),
  title text check (char_length(title) between 1 and 120),
  body text check (char_length(body) <= 4000),
  live_from timestamptz,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index page_sections_key
  on wedding.page_sections (household_id, key) where not is_deleted;

-- "Our story": moments in order, each with an optional photo in the private `wedding-page` bucket.
create table wedding.story_moments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  position integer not null default 0,
  title text not null check (char_length(title) between 1 and 120),
  happened_on date,
  body text check (char_length(body) <= 2000),
  photo_path text check (char_length(photo_path) <= 300),
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

do $$
declare
  t text;
begin
  foreach t in array array['templates', 'categories', 'guest_categories', 'guest_placeholders',
                           'rsvp_answers', 'guest_sessions', 'visits', 'songs', 'page_sections',
                           'story_moments'] loop
    execute format(
      'create trigger touch_updated_at before update on wedding.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table wedding.%I enable row level security', t);
    execute format(
      'create policy members_select on wedding.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    execute format(
      'create policy members_insert on wedding.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on wedding.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
    execute format('grant select, insert, update on wedding.%I to authenticated', t);
    execute format('grant all on wedding.%I to service_role', t);
  end loop;
end;
$$;

-- The answer history is a record: members can read it and add to it, never change it.
revoke update on wedding.rsvp_answers from authenticated;
-- Sessions hold token hashes; members have no reason to read them.
revoke select, insert, update on wedding.guest_sessions from authenticated;

alter table wedding.code_attempts enable row level security;
grant all on wedding.code_attempts to service_role;

-- The page's photos: private, read only through short-lived signed links (ADR-0018).
insert into storage.buckets (id, name, public) values ('wedding-page', 'wedding-page', false)
on conflict (id) do nothing;
