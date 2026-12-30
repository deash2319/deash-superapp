-- "How it feels" (Deon, 30 Dec): a check-in says how the body felt on one day. It is saved only
-- when the person submits it, so a day they skip has no row, and one with nothing marked means
-- everything felt normal. Additive; ADR-0005 amendment.

create table fitness.body_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  -- The day on the person's own clock, not a moment.
  felt_on date not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  unique (id, owner_id, household_id)
);
create unique index body_entries_one_a_day_key
  on fitness.body_entries (household_id, owner_id, felt_on) where not is_deleted;

-- One row for each marked part. Only the part's name is kept, never where on the drawing it was
-- tapped, so the drawing can change.
create table fitness.body_feelings (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null,
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  part text not null check (part in ('neck', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'traps',
    'shoulders', 'chest', 'upper_back', 'biceps', 'triceps', 'forearms', 'abs', 'side_abs',
    'lower_back', 'glutes', 'inner_thighs', 'quads', 'hamstrings', 'shins', 'calves')),
  side text not null check (side in ('left', 'right', 'both')),
  feeling text not null check (feeling in ('good_sore', 'too_sore', 'unworked', 'hurts')),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  -- Joints don't get sore from training or need work.
  constraint body_feelings_joints_only_hurt check (feeling = 'hurts'
    or part not in ('neck', 'elbow', 'wrist', 'hip', 'knee', 'ankle')),
  -- A feeling always belongs to an entry of the same person.
  foreign key (entry_id, owner_id, household_id)
    references fitness.body_entries (id, owner_id, household_id)
);
create unique index body_feelings_one_each_key
  on fitness.body_feelings (entry_id, part, side) where not is_deleted;

create trigger touch_updated_at before update on fitness.body_entries
  for each row execute function core.touch_updated_at();
create trigger touch_updated_at before update on fitness.body_feelings
  for each row execute function core.touch_updated_at();

alter table fitness.body_entries enable row level security;
alter table fitness.body_feelings enable row level security;

-- DECISION: private rows, only ever seen by the person who wrote them, not the other half of the
-- household — ADR-0008. No delete policy or grant: rows are soft deleted (ADR-0003).
do $$
declare
  t text;
begin
  foreach t in array array['body_entries', 'body_feelings'] loop
    execute format('create policy owner_select on fitness.%I for select to authenticated
      using (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
    execute format('create policy owner_insert on fitness.%I for insert to authenticated
      with check (owner_id = (select auth.uid()) and created_by = (select auth.uid())
        and core.is_household_member(household_id))', t);
    execute format('create policy owner_update on fitness.%I for update to authenticated
      using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
      with check (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
    execute format('grant select, insert, update on fitness.%I to authenticated', t);
    execute format('grant all on fitness.%I to service_role', t);
  end loop;
end $$;

-- An injury can now be in any muscle a check-in can mark, not only where lifts load joints.
alter table fitness.injuries drop constraint injuries_area_check;
alter table fitness.injuries add constraint injuries_area_check check (area in ('neck', 'shoulder',
  'upper_back', 'lower_back', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'traps', 'chest', 'biceps',
  'triceps', 'forearms', 'abs', 'side_abs', 'glutes', 'inner_thighs', 'quads', 'hamstrings',
  'shins', 'calves'));

-- Saves a day's check-in, its feelings and any new injuries together, or none of it. Runs as the
-- person calling it, so the policies above still decide. Saving a day again replaces its marks:
-- changed ones are updated and cleared ones soft deleted. Two devices at once: the second waits
-- for the first, then wins whole. Sent twice, it changes nothing more.
create function fitness.save_body_entry(
  p_household_id uuid,
  p_felt_on date,
  p_feelings jsonb,
  p_injuries jsonb default '[]'
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_entry uuid;
begin
  if v_owner is null then
    raise exception 'sign in to save a check-in' using errcode = '42501';
  end if;
  -- A day ahead is allowed for: the person's day can be the server's tomorrow.
  if p_felt_on > current_date + 1 then
    raise exception 'a check-in cannot be for a later day' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_feelings) as f (part text, side text)
    group by f.part having count(*) > 1 and (bool_or(f.side = 'both') or count(*) > 2)
  ) then
    raise exception 'a part is marked twice' using errcode = '22023';
  end if;

  insert into fitness.body_entries as e (household_id, owner_id, felt_on)
  values (p_household_id, v_owner, p_felt_on)
  on conflict (household_id, owner_id, felt_on) where not is_deleted
    do update set updated_at = now()
  returning e.id into v_entry;

  update fitness.body_feelings b
  set is_deleted = true, deleted_at = now(), deleted_by = v_owner
  where b.entry_id = v_entry and not b.is_deleted and not exists (
    select 1 from jsonb_to_recordset(p_feelings) as f (part text, side text)
    where f.part = b.part and f.side = b.side
  );

  insert into fitness.body_feelings as b (entry_id, household_id, owner_id, part, side, feeling)
  select v_entry, p_household_id, v_owner, f.part, f.side, f.feeling
  from jsonb_to_recordset(p_feelings) as f (part text, side text, feeling text)
  on conflict (entry_id, part, side) where not is_deleted
    do update set feeling = excluded.feeling where b.feeling <> excluded.feeling;

  insert into fitness.injuries (household_id, person_id, area, side, level, started_on)
  select p_household_id, v_owner, n.area, n.side, n.level, p_felt_on
  from jsonb_to_recordset(p_injuries) as n (area text, side text, level text)
  where not exists (
    select 1 from fitness.injuries i
    where i.person_id = v_owner and i.household_id = p_household_id and i.area = n.area
      and i.side = n.side and i.healed_on is null and not i.is_deleted
  );

  return v_entry;
end $$;

revoke execute on function fitness.save_body_entry(uuid, date, jsonb, jsonb) from public, anon;
grant execute on function fitness.save_body_entry(uuid, date, jsonb, jsonb) to authenticated;
