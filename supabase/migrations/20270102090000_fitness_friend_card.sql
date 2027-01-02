-- Friend Card (Deon, 1 Jan 2027): friends who built their own fitness apps see how each other's
-- day is going. Each app answers with a small card; nothing is shared but a link and a key.
-- Three private tables and one function. Additive; ADR-0029.

-- What one person lets their friends see. No row, or a new one, shares nothing.
create table fitness.friend_sharing (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  is_paused boolean not null default false,
  shows_workouts boolean not null default false,
  shows_calories boolean not null default false,
  shows_protein boolean not null default false,
  shows_carbs boolean not null default false,
  shows_fat boolean not null default false,
  -- How close each shared total is to their target, in quarters; never the target itself.
  shows_progress boolean not null default false,
  -- Where "today" is for them: a friend's app asks when their own phone is not there to say.
  time_zone text not null default 'Asia/Singapore' check (char_length(time_zone) between 1 and 64),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);
create unique index friend_sharing_live_key
  on fitness.friend_sharing (household_id, owner_id) where not is_deleted;

-- An invite works once, for 7 days. Only the hash of its code is kept. Used or not, it is never
-- erased: using it marks it deleted (ADR-0003).
create table fitness.friend_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id)
);

-- One friend: the address of their app, the key that opens their card, and the hash of the key
-- that opens mine. Their card itself is never stored.
create table fitness.friend_links (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  name text not null check (char_length(name) between 1 and 24),
  url text not null check (char_length(url) <= 2000),
  their_key text,
  my_key_hash text check (my_key_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  -- Removing a friend is a soft delete that wipes both keys, so a removed link can open nothing,
  -- whatever reads the table. The database holds to it, not only the app.
  constraint friend_links_keys_while_connected check (
    case when is_deleted then their_key is null and my_key_hash is null
      else their_key is not null and my_key_hash is not null end)
);
create unique index friend_links_my_key_hash_key on fitness.friend_links (my_key_hash);
create index friend_links_owner_idx on fitness.friend_links (owner_id) where not is_deleted;

-- DECISION: private rows, only ever seen by the person who owns them, not the other half of the
-- household — ADR-0008. No delete policy or grant: rows are soft deleted (ADR-0003).
do $$
declare
  t text;
begin
  foreach t in array array['friend_sharing', 'friend_invites', 'friend_links'] loop
    execute format('create trigger touch_updated_at before update on fitness.%I
      for each row execute function core.touch_updated_at()', t);
    execute format('alter table fitness.%I enable row level security', t);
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

-- A friend's app used an invite: takes it and saves the friend, or neither. Two at once: the
-- second waits for the first and then finds the invite gone. Gives nothing back for an invite
-- that is unknown, used or expired. Only the server's public route runs it (ADR-0029).
create function fitness.accept_friend_invite(
  p_code_hash text,
  p_name text,
  p_url text,
  p_their_key text,
  p_my_key_hash text
) returns table (owner_id uuid, household_id uuid)
language plpgsql
set search_path = ''
as $$
declare
  v_invite fitness.friend_invites;
begin
  update fitness.friend_invites i
  set is_deleted = true, deleted_at = now()
  where i.code_hash = p_code_hash and not i.is_deleted and i.expires_at > now()
  returning i.* into v_invite;
  if v_invite.id is null then
    return;
  end if;

  insert into fitness.friend_links
    (household_id, owner_id, name, url, their_key, my_key_hash, created_by)
  values
    (v_invite.household_id, v_invite.owner_id, p_name, p_url, p_their_key, p_my_key_hash,
     v_invite.owner_id);

  return query select v_invite.owner_id, v_invite.household_id;
end $$;

revoke execute on function fitness.accept_friend_invite(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function fitness.accept_friend_invite(text, text, text, text, text)
  to service_role;

-- Deon said what his friends may see (1 Jan 2027): workouts, calories and protein, with how close
-- he is to his targets. Everyone else starts with everything off.
insert into fitness.friend_sharing
  (household_id, owner_id, created_by, shows_workouts, shows_calories, shows_protein, shows_progress)
select m.household_id, p.id, p.id, true, true, true, true
from core.profiles p
join core.household_members m on m.user_id = p.id and not m.is_deleted
where lower(split_part(btrim(p.display_name), ' ', 1)) = 'deon' and not p.is_deleted;
