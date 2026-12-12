-- Run this once in the Supabase SQL Editor (Supabase dashboard -> SQL Editor -> New query)

create table if not exists public.people (
  id text primary key,        -- 'ash' | 'deon' | 'joint'
  name text not null,
  color text not null
);

insert into public.people (id, name, color) values
  ('ash', 'ash', '#1F8A70'),
  ('deon', 'deon', '#5B5FEF'),
  ('joint', 'us', '#C9A036')
on conflict (id) do nothing;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  person_id text not null references public.people(id),
  all_day boolean not null default false,
  start_at timestamptz not null,
  end_at timestamptz,
  recurrence text,            -- null | 'daily' | 'weekly' | 'monthly' | 'yearly'
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Safe to re-run: adds the column if you set this project up before
-- recurring events existed.
alter table public.events add column if not exists recurrence text;

-- Safe to re-run: adds the column for "AM" / "PM" (no specific time)
-- schedules if you set this project up before that existed.
alter table public.events add column if not exists period text;

-- A single row holding app-wide settings — currently just the solid color
-- used for the home-screen (Apple touch) icon.
create table if not exists public.app_settings (
  id text primary key default 'main',
  icon_color text not null default '#1F8A70'
);

insert into public.app_settings (id, icon_color) values ('main', '#1F8A70')
on conflict (id) do nothing;

alter table public.app_settings enable row level security;

-- Readable by anyone (even signed out) so the icon route can render it
-- on the login page too; only signed-in users can change it.
create policy "anyone can read the icon color"
  on public.app_settings for select
  to anon, authenticated
  using (true);

create policy "logged-in users can update the icon color"
  on public.app_settings for update
  to authenticated
  using (true);

alter table public.people enable row level security;
alter table public.events enable row level security;

-- Both of you are the only accounts that will ever exist in this project's
-- Supabase Auth, so "logged in" is all the permission check we need:
-- any authenticated user can read and write everything.

create policy "logged-in users can read people"
  on public.people for select
  to authenticated
  using (true);

create policy "logged-in users can read events"
  on public.events for select
  to authenticated
  using (true);

create policy "logged-in users can insert events"
  on public.events for insert
  to authenticated
  with check (true);

create policy "logged-in users can update events"
  on public.events for update
  to authenticated
  using (true);

create policy "logged-in users can delete events"
  on public.events for delete
  to authenticated
  using (true);

create policy "logged-in users can update people"
  on public.people for update
  to authenticated
  using (true);