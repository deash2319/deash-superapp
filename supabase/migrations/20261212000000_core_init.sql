-- Shared `core` schema: who is in the household, and data every app needs.
-- DECISION: deletes are soft; `authenticated` has no DELETE anywhere — ADR-0003

create schema core;
grant usage on schema core to authenticated, service_role;

create function core.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table core.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

create table core.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  user_id uuid not null references auth.users (id),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index household_members_live_key
  on core.household_members (household_id, user_id) where not is_deleted;
create index household_members_user_idx on core.household_members (user_id) where not is_deleted;

-- security definer: policies on household_members would otherwise recurse into themselves.
create function core.is_household_member(target_household uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from core.household_members
    where household_id = target_household
      and user_id = (select auth.uid())
      and not is_deleted
  );
$$;

create function core.shares_household(other_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from core.household_members mine
    join core.household_members theirs using (household_id)
    where mine.user_id = (select auth.uid())
      and theirs.user_id = other_user
      and not mine.is_deleted
      and not theirs.is_deleted
  );
$$;

-- One row per person; `id` is the auth user, so there is no household_id here.
create table core.profiles (
  id uuid primary key references auth.users (id),
  display_name text not null,
  avatar_path text,
  colour text,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

create table core.user_app_prefs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  user_id uuid not null default auth.uid() references auth.users (id),
  app_slug text not null,
  is_pinned boolean not null default false,
  is_hidden boolean not null default false,
  position integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index user_app_prefs_live_key
  on core.user_app_prefs (household_id, user_id, app_slug) where not is_deleted;

create table core.integrations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  integration text not null,
  is_enabled boolean not null default false,
  -- Non-secret settings only; keys live in environment variables.
  config jsonb not null default '{}',
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index integrations_live_key
  on core.integrations (household_id, integration) where not is_deleted;

create table core.jobs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  kind text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  payload jsonb not null default '{}',
  result jsonb,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

create table core.activity_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  app_slug text not null,
  action text not null,
  summary text not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

-- Insert-only keep-alive log, written by the server's service role. Exempt from soft delete (ADR-0003).
create table core.heartbeat (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);

do $$
declare
  t text;
begin
  foreach t in array array[
    'households', 'household_members', 'profiles', 'user_app_prefs',
    'integrations', 'jobs', 'activity_log'
  ] loop
    execute format(
      'create trigger touch_updated_at before update on core.%I
         for each row execute function core.touch_updated_at()', t);
  end loop;

  foreach t in array array[
    'households', 'household_members', 'profiles', 'user_app_prefs',
    'integrations', 'jobs', 'activity_log', 'heartbeat'
  ] loop
    execute format('alter table core.%I enable row level security', t);
  end loop;

  -- Tables where any household member may read, add and change rows.
  foreach t in array array['integrations', 'jobs', 'activity_log'] loop
    execute format(
      'create policy members_select on core.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
    execute format(
      'create policy members_insert on core.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on core.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
    execute format('grant select, insert, update on core.%I to authenticated', t);
  end loop;
end;
$$;

-- Households and memberships are set up by an admin, never from the app.
create policy members_select on core.households for select to authenticated
  using (core.is_household_member(id));
create policy members_update on core.households for update to authenticated
  using (core.is_household_member(id)) with check (core.is_household_member(id));
grant select, update on core.households to authenticated;

create policy members_select on core.household_members for select to authenticated
  using (core.is_household_member(household_id));
grant select on core.household_members to authenticated;

create policy household_select on core.profiles for select to authenticated
  using (id = (select auth.uid()) or core.shares_household(id));
create policy own_insert on core.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy own_update on core.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, insert, update on core.profiles to authenticated;

create policy members_select on core.user_app_prefs for select to authenticated
  using (core.is_household_member(household_id));
create policy own_insert on core.user_app_prefs for insert to authenticated
  with check (core.is_household_member(household_id) and user_id = (select auth.uid()));
create policy own_update on core.user_app_prefs for update to authenticated
  using (core.is_household_member(household_id) and user_id = (select auth.uid()))
  with check (core.is_household_member(household_id) and user_id = (select auth.uid()));
grant select, insert, update on core.user_app_prefs to authenticated;

grant all on all tables in schema core to service_role;
grant usage, select on all sequences in schema core to service_role;

revoke execute on all functions in schema core from public;
grant execute on function core.is_household_member(uuid), core.shares_household(uuid)
  to authenticated, service_role;
