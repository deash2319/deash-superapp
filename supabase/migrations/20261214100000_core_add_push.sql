-- Web push for every mini-app: the phones that asked for notifications, and a way for the
-- database's own scheduler to call the app's cron routes more often than Vercel Hobby allows.
-- DECISION: subscriptions are private to the person who turned them on — ADR-0008, ADR-0010
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003

-- pg_net makes HTTP calls from SQL; pg_cron runs SQL on a schedule. Both ship with Supabase.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- One row per phone (or browser) per app that turned notifications on. On iPhone every
-- installed icon is its own web app, so the same phone has one row for each app it allows.
create table core.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- Only this person reads or changes the row: the address and keys let anyone who has them
  -- send notifications to their phone.
  owner_id uuid not null default auth.uid() references auth.users (id),
  -- Which mini-app's icon asked, by slug. No foreign key (cross-app references are id + slug).
  app_slug text not null check (app_slug ~ '^[a-z][a-z0-9]*$'),
  -- The push service's address for this phone, e.g. https://web.push.apple.com/…
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  -- The phone's public key and secret, used to encrypt each message so only it can read it.
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  -- Which device and browser, so Settings can say "this iPhone" later. Never used for access.
  user_agent text check (char_length(user_agent) <= 500),
  last_sent_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

-- A phone's address is live in one row at a time; turning it off and on again adds a new row.
create unique index push_subscriptions_endpoint_key
  on core.push_subscriptions (endpoint) where not is_deleted;
-- The sender looks up one person's phones for one app.
create index push_subscriptions_owner_idx
  on core.push_subscriptions (owner_id, app_slug) where not is_deleted;

create trigger touch_updated_at before update on core.push_subscriptions
  for each row execute function core.touch_updated_at();

alter table core.push_subscriptions enable row level security;

create policy owner_select on core.push_subscriptions for select to authenticated
  using (owner_id = (select auth.uid()) and core.is_household_member(household_id));
create policy owner_insert on core.push_subscriptions for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and created_by = (select auth.uid())
    and core.is_household_member(household_id)
  );
create policy owner_update on core.push_subscriptions for update to authenticated
  using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (owner_id = (select auth.uid()) and core.is_household_member(household_id));

grant select, insert, update on core.push_subscriptions to authenticated;
-- The scheduled sender reads everyone's phones with the service role (ADR-0010).
grant all on core.push_subscriptions to service_role;

-- Calls one of the app's cron routes (`/api/cron/...`) with the cron secret, the way Vercel's
-- own cron does. pg_cron jobs use it to run a route every minute, which Vercel Hobby cannot.
-- The address and secret live in Supabase Vault, never in git:
--   app_url      the production address, e.g. https://example.vercel.app (no trailing slash)
--   cron_secret  the same value as CRON_SECRET in Vercel
-- With either missing it does nothing and returns null, so a fresh or local database is quiet.
create function core.call_cron_route(route text) returns bigint
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  app_url text;
  secret text;
begin
  if route !~ '^/api/cron/[a-z0-9/-]+$' then
    raise exception 'call_cron_route: % is not a cron route', route;
  end if;

  select decrypted_secret into app_url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret';
  if app_url is null or secret is null or app_url = '' or secret = '' then
    return null;
  end if;

  return net.http_get(
    url := rtrim(app_url, '/') || route,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret),
    timeout_milliseconds := 10000
  );
end;
$$;

-- Only the scheduler (running as the database owner) may call it: it reads a secret.
revoke execute on function core.call_cron_route(text) from public, anon, authenticated;
