-- Money: the stops on the split slider, kept for the household so both of you can change them.
-- DECISION: a percentage names the person it belongs to, not who paid — ADR-0022
-- Additive: one new table; the app that is live now never reads it.

-- "person_id covers percent, the other person the rest". Changing one never touches a saved bill.
create table money.split_presets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  person_id uuid not null references auth.users (id),
  percent numeric(5, 2) not null check (percent between 0 and 100),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create index split_presets_household_idx on money.split_presets (household_id) where not is_deleted;

create trigger touch_updated_at before update on money.split_presets
  for each row execute function core.touch_updated_at();

alter table money.split_presets enable row level security;
-- No DELETE grant: repositories set is_deleted instead.
grant select, insert, update on money.split_presets to authenticated;
grant all on money.split_presets to service_role;

create policy members_select on money.split_presets for select to authenticated
  using (core.is_household_member(household_id));
create policy members_insert on money.split_presets for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.in_household(household_id, person_id)
  );
create policy members_update on money.split_presets for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and money.in_household(household_id, person_id)
  );
