-- Places: where we want to eat and go, and what we thought of it (Deon, 2 Jan 2027). A place comes
-- in through Claude as `waiting` and one of us approves it in the app. Additive only: a new schema.
-- Places, visits and plans are the household's; a rating and a "want to go" are written by their
-- owner alone and read by both; settings are private (ADR-0008).
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003
-- DECISION: nothing from Google is kept but the id of a place — ADR-0034

create schema pins;
grant usage on schema pins to authenticated, service_role;

create table pins.places (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  section text not null check (section in ('eat', 'see')),
  kind text not null check (char_length(kind) between 1 and 20),
  name text not null check (char_length(name) between 1 and 120),
  summary text not null check (char_length(summary) between 1 and 200),
  country text not null check (country ~ '^[A-Z]{2}$'),
  city text not null check (char_length(city) between 1 and 80),
  area text check (char_length(area) between 1 and 80),
  address text check (char_length(address) between 1 and 300),
  postal_code text check (char_length(postal_code) between 1 and 12),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  google_place_id text check (char_length(google_place_id) between 1 and 300),
  cuisines text[] not null default '{}' check (cardinality(cuisines) <= 6),
  -- What one person pays, in the place's own currency; the SGD figure sorts it into a price tab.
  price_low_cents bigint check (price_low_cents >= 0),
  price_high_cents bigint check (price_high_cents >= price_low_cents),
  currency text not null default 'SGD' check (currency ~ '^[A-Z]{3}$'),
  price_sgd_cents integer check (price_sgd_cents >= 0),
  -- {"mon":[{"open":"10:30","close":"17:00"}],"tue":[]}: an empty day is closed, a missing one unknown.
  hours jsonb check (jsonb_typeof(hours) = 'object'),
  hours_checked_on date,
  vibes text[] not null default '{}' check (cardinality(vibes) <= 8),
  warnings text[] not null default '{}' check (cardinality(warnings) <= 8),
  key_points text[] not null default '{}' check (cardinality(key_points) <= 12),
  -- Names of the fields Claude guessed, shown in orange until a person settles them.
  unsure text[] not null default '{}' check (cardinality(unsure) <= 20),
  closure text not null default 'open' check (closure in ('open', 'maybe-closed', 'closed')),
  closure_checked_on date,
  decided_by uuid references auth.users (id),
  decided_at timestamptz,
  source text not null default 'app',
  source_ref text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  -- Lets every other table point at a place of the same household, and no one else's.
  constraint places_household_key unique (id, household_id),
  constraint places_whole_point check ((latitude is null) = (longitude is null)),
  constraint places_whole_price check ((price_low_cents is null) = (price_high_cents is null))
);
create index places_household_idx on pins.places (household_id) where not is_deleted;
create unique index places_source_key
  on pins.places (household_id, source, source_ref) where not is_deleted;

create table pins.links (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  place_id uuid not null,
  url text not null check (url ~ '^https://' and char_length(url) <= 500),
  platform text not null check (platform in ('instagram', 'tiktok', 'youtube', 'other')),
  -- The post's own id, so the same reel shared twice is known; the address itself when it has none.
  external_id text not null check (char_length(external_id) between 1 and 500),
  posted_by text check (char_length(posted_by) between 1 and 100),
  posted_on date,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (place_id, household_id) references pins.places (id, household_id)
);
create unique index links_live_key
  on pins.links (place_id, platform, external_id) where not is_deleted;

create table pins.stills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  place_id uuid not null,
  -- In the `pins-media` bucket, as `<yyyy>/<file>.jpg` in the household's folder.
  path text not null check (path ~ '^[0-9]{4}/[a-z0-9-]+\.jpg$'),
  position smallint not null check (position between 1 and 20),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint stills_place_key unique (id, place_id),
  foreign key (place_id, household_id) references pins.places (id, household_id)
);
create index stills_place_idx on pins.stills (place_id) where not is_deleted;
-- One cover a place, by being a column of the place and not a mark on each photo.
alter table pins.places add column cover_still_id uuid;
alter table pins.places add constraint places_cover_is_own
  foreign key (cover_still_id, id) references pins.stills (id, place_id);

-- A date or visit planned from Places. The event itself is Calendar's; only its id is kept, with no
-- foreign key across apps.
create table pins.plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  place_id uuid not null,
  event_id uuid not null,
  starts_at timestamptz not null,
  kind text not null default 'date' check (kind in ('date', 'visit')),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint plans_household_key unique (id, household_id),
  foreign key (place_id, household_id) references pins.places (id, household_id)
);
create unique index plans_event_key on pins.plans (event_id) where not is_deleted;
create index plans_starts_idx on pins.plans (starts_at) where not is_deleted;

create table pins.visits (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  place_id uuid not null,
  visited_on date not null,
  -- Both of us together, in SGD.
  spent_cents integer check (spent_cents >= 0),
  line text check (char_length(line) between 1 and 300),
  reorder text check (char_length(reorder) between 1 and 300),
  avoid text check (char_length(avoid) between 1 and 300),
  plan_id uuid,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint visits_household_key unique (id, household_id),
  foreign key (place_id, household_id) references pins.places (id, household_id),
  foreign key (plan_id, household_id) references pins.plans (id, household_id)
);
create index visits_household_idx on pins.visits (household_id, visited_on) where not is_deleted;
create unique index visits_plan_key on pins.visits (plan_id) where not is_deleted;

create table pins.visit_photos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  visit_id uuid not null,
  path text not null check (path ~ '^[0-9]{4}/[a-z0-9-]+\.jpg$'),
  position smallint not null check (position between 1 and 20),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (visit_id, household_id) references pins.visits (id, household_id)
);
create index visit_photos_visit_idx on pins.visit_photos (visit_id) where not is_deleted;

create table pins.ratings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  visit_id uuid not null,
  -- Half stars: 1 is half a star, 10 is five.
  half_stars smallint not null check (half_stars between 1 and 10),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (visit_id, household_id) references pins.visits (id, household_id)
);
create unique index ratings_live_key on pins.ratings (visit_id, owner_id) where not is_deleted;

create table pins.wants (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  place_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (place_id, household_id) references pins.places (id, household_id)
);
create unique index wants_live_key on pins.wants (place_id, owner_id) where not is_deleted;

create table pins.person_settings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  country text not null default 'SG' check (country ~ '^[A-Z]{2}$'),
  is_after_visit_on boolean not null default true,
  is_date_night_on boolean not null default true,
  is_closed_check_on boolean not null default true,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index person_settings_live_key
  on pins.person_settings (household_id, owner_id) where not is_deleted;

-- What was already sent, so that nobody is reminded of the same thing twice. A person writes one
-- too, to say "we have one planned" for a month.
create table pins.reminders_sent (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  kind text not null check (kind in ('after-visit', 'date-night', 'maybe-closed')),
  -- The plan's id, or the month as YYYY-MM.
  key text not null check (char_length(key) between 1 and 60),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index reminders_sent_live_key
  on pins.reminders_sent (owner_id, kind, key) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array[
    'places', 'links', 'stills', 'plans', 'visits', 'visit_photos', 'ratings', 'wants',
    'person_settings', 'reminders_sent'
  ] loop
    execute format(
      'create trigger touch_updated_at before update on pins.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table pins.%I enable row level security', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on pins.%I to authenticated', t);
    execute format('grant all on pins.%I to service_role', t);
  end loop;

  foreach t in array array['places', 'links', 'stills', 'plans', 'visits', 'visit_photos'] loop
    execute format(
      'create policy members_select on pins.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    execute format(
      'create policy members_insert on pins.%I for insert to authenticated
         with check (created_by = (select auth.uid()) and core.is_household_member(household_id))', t);
    execute format(
      'create policy members_update on pins.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
  end loop;

  foreach t in array array['ratings', 'wants', 'person_settings', 'reminders_sent'] loop
    execute format(
      'create policy owner_insert on pins.%I for insert to authenticated
         with check (
           owner_id = (select auth.uid())
           and created_by = (select auth.uid())
           and core.is_household_member(household_id))', t);
    execute format(
      'create policy owner_update on pins.%I for update to authenticated
         using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
         with check (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
  end loop;

  foreach t in array array['ratings', 'wants'] loop
    execute format(
      'create policy members_select on pins.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
  end loop;
  foreach t in array array['person_settings', 'reminders_sent'] loop
    execute format(
      'create policy owner_select on pins.%I for select to authenticated
         using (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
  end loop;
end;
$$;

-- Private bucket for stills and our own photos. The first folder of each path is the household,
-- which decides access. No update or delete policy: a photo is written once.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pins-media', 'pins-media', false, 512000, array['image/jpeg']);

create policy pins_media_select on storage.objects for select to authenticated
  using (
    bucket_id = 'pins-media'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
create policy pins_media_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'pins-media'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
