-- How each person has set up Our Hub: the look and the widgets on their home page, separately for
-- laptop and phone, and what is behind the glass (ADR-0025). One live row per person; no row means
-- the original page. Private to its owner: the other person's arrangement is nobody's business.
create table core.hub_prefs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  user_id uuid not null default auth.uid() references auth.users (id),
  laptop_style text not null default 'classic' check (laptop_style in ('classic', 'glass')),
  phone_style text not null default 'classic' check (phone_style in ('classic', 'glass')),
  -- Lists of {id, size, options}, checked by the app; null until the person arranges that screen.
  laptop_widgets jsonb check (jsonb_typeof(laptop_widgets) = 'array'),
  phone_widgets jsonb check (jsonb_typeof(phone_widgets) = 'array'),
  -- Names the app knows (HUB_BACKDROPS, HUB_EFFECTS), so a new one needs no migration.
  backdrop text not null default 'valley' check (backdrop ~ '^[a-z]{1,40}$'),
  effect text not null default 'match' check (effect ~ '^[a-z]{1,40}$'),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

create unique index hub_prefs_live_key
  on core.hub_prefs (household_id, user_id) where not is_deleted;

create trigger touch_updated_at before update on core.hub_prefs
  for each row execute function core.touch_updated_at();

alter table core.hub_prefs enable row level security;

create policy owner_select on core.hub_prefs for select to authenticated
  using (user_id = (select auth.uid()) and core.is_household_member(household_id));
create policy owner_insert on core.hub_prefs for insert to authenticated
  with check (core.is_household_member(household_id)
    and user_id = (select auth.uid()) and created_by = (select auth.uid()));
create policy owner_update on core.hub_prefs for update to authenticated
  using (user_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (user_id = (select auth.uid()) and core.is_household_member(household_id));

grant select, insert, update on core.hub_prefs to authenticated;
grant all on core.hub_prefs to service_role;
