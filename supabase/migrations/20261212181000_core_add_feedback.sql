-- Feedback notes: ideas and bug reports written from any mini-app's Settings, all read on the hub.
-- It lives in `core` because every app writes to it and no app owns it; `core` is already an
-- exposed schema, so nothing new needs exposing in the Data API.
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003

create table core.feedback (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- Which mini-app the note is about, by slug ('shell' for Our Hub itself). No foreign key, so
  -- deleting an app keeps its notes (01-architecture: cross-app references are id + slug).
  app_slug text not null check (app_slug ~ '^[a-z][a-z0-9]*$'),
  -- The screen the note is about, as its path ('/aligner/photos'); null means the whole app.
  screen text check (screen is null or (screen ~ '^/' and char_length(screen) <= 200)),
  kind text not null check (kind in ('idea', 'bug')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'done')),
  done_at timestamptz,
  done_by uuid references auth.users (id),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint feedback_done_has_time check ((status = 'done') = (done_at is not null))
);

-- The hub lists open notes newest first, filtered by app.
create index feedback_list_idx
  on core.feedback (household_id, status, created_at desc) where not is_deleted;

create trigger touch_updated_at before update on core.feedback
  for each row execute function core.touch_updated_at();

alter table core.feedback enable row level security;

create policy members_select on core.feedback for select to authenticated
  using (core.is_household_member(household_id));
create policy members_insert on core.feedback for insert to authenticated
  with check (core.is_household_member(household_id) and created_by = (select auth.uid()));
create policy members_update on core.feedback for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id));

grant select, insert, update on core.feedback to authenticated;
grant all on core.feedback to service_role;
