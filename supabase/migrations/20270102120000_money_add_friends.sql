-- Money: friends are saved people, can be the payer, and can be in groups; what they pay back is
-- kept payment by payment.
-- DECISION: saved friends, debts in both directions, payments one by one — ADR-0031
--
-- Additive, and the app that is live now keeps working until the next deploy. It still writes a
-- friend as a typed name with a running total (`name`, `paid_cents`); the triggers at the end turn
-- what it writes, and what is there already, into saved friends and payments. They and the two old
-- columns can go once the new app has been live for a while (TODO).

create table money.friends (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 40),
  -- One of the app's avatar colours, by number.
  colour smallint not null default 0 check (colour between 0 and 99),
  paynow_name text check (char_length(paynow_name) between 1 and 100),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint friends_household_key unique (id, household_id)
);
create index friends_household_idx on money.friends (household_id) where not is_deleted;
comment on table money.friends is 'People either of you shares bills with. Two can have the same name.';
comment on column money.friends.paynow_name is 'The name their bank shows; never leaves the app.';

create table money.friend_groups (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  name text not null check (char_length(name) between 1 and 40),
  icon text not null check (char_length(icon) between 1 and 16),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint friend_groups_household_key unique (id, household_id)
);
create index friend_groups_household_idx on money.friend_groups (household_id) where not is_deleted;
comment on table money.friend_groups is 'Shortcuts for picking friends. Changing one never changes a bill.';

create table money.friend_group_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  group_id uuid not null,
  friend_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (group_id, household_id) references money.friend_groups (id, household_id),
  foreign key (friend_id, household_id) references money.friends (id, household_id)
);
create unique index friend_group_members_live_key
  on money.friend_group_members (group_id, friend_id) where not is_deleted;

-- Money paid between a friend and one of you, in either direction. It moves no money.
create table money.friend_payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  friend_id uuid not null,
  member_id uuid not null references auth.users (id),
  direction text not null check (direction in ('to-member', 'to-friend')),
  -- Zero settles entries that cancel out.
  amount_cents bigint not null check (amount_cents >= 0),
  paid_on date not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint friend_payments_household_key unique (id, household_id),
  foreign key (friend_id, household_id) references money.friends (id, household_id)
);
create index friend_payments_friend_idx on money.friend_payments (friend_id) where not is_deleted;
comment on column money.friend_payments.direction is
  'to-member: the friend paid one of you. to-friend: one of you paid the friend.';

-- A bill a friend paid names them instead of one of you.
alter table money.friend_bills
  alter column owed_to drop not null,
  add column paid_by_friend uuid,
  add column amount_cents bigint check (amount_cents > 0),
  add column present uuid[] check (cardinality(present) <= 60),
  add foreign key (paid_by_friend, household_id) references money.friends (id, household_id),
  add constraint friend_bills_one_payer check ((owed_to is null) <> (paid_by_friend is null));
comment on column money.friend_bills.amount_cents is 'The whole bill. Null on bills from before friends were saved.';
comment on column money.friend_bills.present is 'Who was in on it, friends and the two of you, to split it again when it is edited.';

-- What one friend and one of you owe each other for a bill.
alter table money.friend_shares
  add column friend_id uuid,
  add column member_id uuid references auth.users (id),
  add column direction text not null default 'to-member' check (direction in ('to-member', 'to-friend')),
  add column settled_by uuid,
  add foreign key (friend_id, household_id) references money.friends (id, household_id),
  add foreign key (settled_by, household_id) references money.friend_payments (id, household_id);
create index friend_shares_friend_idx on money.friend_shares (friend_id) where not is_deleted;
comment on column money.friend_shares.direction is
  'to-member: the friend owes one of you. to-friend: one of you owes the friend, who paid.';
comment on column money.friend_shares.settled_by is
  'The payment that settled it. It stays settled when the bill is changed later.';
comment on column money.friend_shares.paid_cents is
  'Only written by the app from before money.friend_payments; kept in step by a trigger.';

do $$
declare
  t text;
begin
  foreach t in array array['friends', 'friend_groups', 'friend_group_members', 'friend_payments'] loop
    execute format(
      'create trigger touch_updated_at before update on money.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table money.%I enable row level security', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on money.%I to authenticated', t);
    execute format('grant all on money.%I to service_role', t);
    execute format(
      'create policy members_select on money.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
  end loop;
  foreach t in array array['friends', 'friend_groups', 'friend_group_members'] loop
    execute format(
      'create policy members_insert on money.%I for insert to authenticated
         with check (core.is_household_member(household_id) and created_by = (select auth.uid()))', t);
    execute format(
      'create policy members_update on money.%I for update to authenticated
         using (core.is_household_member(household_id))
         with check (core.is_household_member(household_id))', t);
  end loop;
end;
$$;

create policy members_insert on money.friend_payments for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.in_household(household_id, member_id)
  );
create policy members_update on money.friend_payments for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and money.in_household(household_id, member_id)
  );

-- A bill can have no `owed_to` now, and a share names one of you.
drop policy members_insert on money.friend_bills;
create policy members_insert on money.friend_bills for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (owed_to is null or money.in_household(household_id, owed_to))
  );
drop policy members_update on money.friend_bills;
create policy members_update on money.friend_bills for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and (owed_to is null or money.in_household(household_id, owed_to))
  );
drop policy members_insert on money.friend_shares;
create policy members_insert on money.friend_shares for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (member_id is null or money.in_household(household_id, member_id))
  );
drop policy members_update on money.friend_shares;
create policy members_update on money.friend_shares for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and (member_id is null or money.in_household(household_id, member_id))
  );

-- What a friend and one of you owe each other: plus is owed to you, minus is owed to the friend.
create function money.friend_balance(p_friend uuid, p_member uuid) returns bigint
language sql stable security invoker set search_path = ''
as $$
  select coalesce((
    select sum(case s.direction when 'to-member' then s.owes_cents else -s.owes_cents end)
    from money.friend_shares s
    join money.friend_bills b on b.id = s.bill_id and not b.is_deleted
    where s.friend_id = p_friend and s.member_id = p_member and not s.is_deleted
  ), 0)::bigint - coalesce((
    select sum(case direction when 'to-member' then amount_cents else -amount_cents end)
    from money.friend_payments
    where friend_id = p_friend and member_id = p_member and not is_deleted
  ), 0)::bigint;
$$;

-- Records a payment as the person saw it: `p_balance` and, when it settles everything, the shares
-- on their screen. If either is not what is there now, nothing is saved. All of it or none.
create function money.record_friend_payment(
  p_id uuid,
  p_friend uuid,
  p_member uuid,
  p_direction text,
  p_amount_cents bigint,
  p_paid_on date,
  p_balance bigint,
  p_settles uuid[]
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  before money.friend_payments;
  household uuid;
  unsettled uuid[];
begin
  select * into before from money.friend_payments where id = p_id;
  if found then
    -- Sent again after the answer got lost. With anything else in it, it is not what was saved.
    return case
      when not before.is_deleted and before.friend_id = p_friend and before.member_id = p_member
        and before.direction = p_direction and before.amount_cents = p_amount_cents then 'saved'
      else 'changed-meanwhile'
    end;
  end if;
  -- Locks the friend, so two phones settle one after the other.
  select household_id into household from money.friends where id = p_friend for update;
  if household is null then
    return 'not-found';
  end if;
  if money.friend_balance(p_friend, p_member) <> p_balance then
    return 'changed-meanwhile';
  end if;
  if cardinality(p_settles) > 0 then
    select array_agg(s.id order by s.id) into unsettled
    from money.friend_shares s
    join money.friend_bills b on b.id = s.bill_id and not b.is_deleted
    where s.friend_id = p_friend and s.member_id = p_member
      and s.settled_by is null and not s.is_deleted;
    if p_amount_cents <> abs(p_balance)
      or unsettled is distinct from (select array_agg(s order by s) from unnest(p_settles) s) then
      return 'changed-meanwhile';
    end if;
  end if;
  insert into money.friend_payments
    (id, household_id, friend_id, member_id, direction, amount_cents, paid_on)
  values (p_id, household, p_friend, p_member, p_direction, p_amount_cents, p_paid_on);
  update money.friend_shares set settled_by = p_id where id = any (p_settles);
  return 'saved';
end;
$$;

-- Saves a bill with everything that is owed for it, or nothing of it. What settled a share stays, and
-- shares that are no longer in the list are soft-deleted.
create function money.save_friend_bill(p_bill jsonb, p_shares jsonb) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  bill money.friend_bills := jsonb_populate_record(null::money.friend_bills, p_bill);
  before money.friend_bills;
begin
  select * into before from money.friend_bills where id = bill.id for update;
  if before.is_deleted then
    return 'not-found';
  end if;
  if before.id is null then
    insert into money.friend_bills
      (id, household_id, owed_to, paid_by_friend, spent_on, description, note, amount_cents,
       present, created_at)
    values
      (bill.id, bill.household_id, bill.owed_to, bill.paid_by_friend, bill.spent_on,
       bill.description, bill.note, bill.amount_cents, bill.present, bill.created_at);
  else
    update money.friend_bills
    set owed_to = bill.owed_to, paid_by_friend = bill.paid_by_friend, spent_on = bill.spent_on,
      description = bill.description, note = bill.note, amount_cents = bill.amount_cents,
      present = bill.present
    where id = bill.id;
  end if;

  update money.friend_shares s
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where s.bill_id = bill.id and not s.is_deleted
    and not exists (
      select 1 from jsonb_populate_recordset(null::money.friend_shares, p_shares) kept
      where kept.id = s.id
    );
  update money.friend_shares s
  set direction = kept.direction, owes_cents = kept.owes_cents, position = kept.position
  from jsonb_populate_recordset(null::money.friend_shares, p_shares) kept
  where s.id = kept.id and s.bill_id = bill.id;
  insert into money.friend_shares
    (id, household_id, bill_id, friend_id, member_id, name, direction, owes_cents, position)
  select added.id, bill.household_id, bill.id, added.friend_id, added.member_id,
    -- Only for the app from before, which reads it.
    (select f.name from money.friends f where f.id = added.friend_id),
    added.direction, added.owes_cents, added.position
  from jsonb_populate_recordset(null::money.friend_shares, p_shares) added
  where not exists (select 1 from money.friend_shares s where s.id = added.id);
  return 'saved';
end;
$$;

-- Takes a payment back, and with it what it settled.
create function money.undo_friend_payment(p_id uuid) returns text
language plpgsql security invoker set search_path = ''
as $$
begin
  update money.friend_payments
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where id = p_id and not is_deleted;
  if not found then
    return 'not-found';
  end if;
  update money.friend_shares set settled_by = null where settled_by = p_id;
  return 'saved';
end;
$$;

revoke execute on function
  money.friend_balance(uuid, uuid),
  money.record_friend_payment(uuid, uuid, uuid, text, bigint, date, bigint, uuid[]),
  money.save_friend_bill(jsonb, jsonb),
  money.undo_friend_payment(uuid)
from public, anon;
grant execute on function
  money.friend_balance(uuid, uuid),
  money.record_friend_payment(uuid, uuid, uuid, text, bigint, date, bigint, uuid[]),
  money.save_friend_bill(jsonb, jsonb),
  money.undo_friend_payment(uuid)
to authenticated, service_role;

-- From typed names to saved friends ------------------------------------------------------------

-- Gives a share with only a typed name its friend: the household's one of that name, or a new one.
create function money.adopt_typed_friend() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  -- The new app always says who it is; the old one only changes the name.
  if tg_op = 'UPDATE' and (
    new.friend_id is distinct from old.friend_id or lower(new.name) = lower(old.name)
  ) then
    return new;
  end if;
  if tg_op = 'INSERT' and new.friend_id is not null then
    return new;
  end if;
  select id into new.friend_id
  from money.friends
  where household_id = new.household_id and lower(name) = lower(new.name) and not is_deleted
  order by created_at, id
  limit 1;
  if new.friend_id is null then
    insert into money.friends (household_id, name, colour)
    values (
      new.household_id, new.name,
      (select count(*) % 6 from money.friends where household_id = new.household_id)
    )
    returning id into new.friend_id;
  end if;
  new.member_id := coalesce(
    new.member_id, (select owed_to from money.friend_bills where id = new.bill_id));
  return new;
end;
$$;

-- Keeps the payments in step with the running total the old app writes.
create function money.adopt_paid_total() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  difference bigint := new.paid_cents - case tg_op when 'INSERT' then 0 else old.paid_cents end;
  payment uuid;
begin
  if difference = 0 or new.friend_id is null or new.member_id is null then
    return null;
  end if;
  insert into money.friend_payments
    (household_id, friend_id, member_id, direction, amount_cents, paid_on)
  values (
    new.household_id, new.friend_id, new.member_id,
    case when difference > 0 then 'to-member' else 'to-friend' end,
    abs(difference), (now() at time zone 'Asia/Singapore')::date
  )
  returning id into payment;
  update money.friend_shares
  set settled_by = case when new.paid_cents >= new.owes_cents then payment end
  where id = new.id;
  return null;
end;
$$;

-- The old app can change which of you a bill is owed to.
create function money.move_friend_debts() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  update money.friend_shares
  set member_id = new.owed_to
  where bill_id = new.id and member_id = old.owed_to and direction = 'to-member';
  return null;
end;
$$;

-- What is there already. Nobody is signed in while a migration runs, so the rows say who made them,
-- and when they last changed stays as it is, as that is the best date there is for what was paid.
alter table money.friend_shares disable trigger touch_updated_at;
insert into money.friends (household_id, name, colour, created_by, created_at)
select
  household_id, name,
  ((row_number() over (partition by household_id order by created_at, name) - 1) % 6)::smallint,
  created_by, created_at
from (
  select distinct on (s.household_id, lower(s.name))
    s.household_id, s.name, s.created_by, s.created_at
  from money.friend_shares s
  join money.friend_bills b on b.id = s.bill_id and not b.is_deleted
  where not s.is_deleted
  order by s.household_id, lower(s.name), s.created_at, s.id
) typed;

update money.friend_shares s
set friend_id = f.id, member_id = b.owed_to
from money.friends f, money.friend_bills b
where not s.is_deleted
  and f.household_id = s.household_id and lower(f.name) = lower(s.name)
  and b.id = s.bill_id and not b.is_deleted;

-- A payment takes its share's id, to find it again just below.
insert into money.friend_payments
  (id, household_id, friend_id, member_id, direction, amount_cents, paid_on, created_by, created_at)
select
  id, household_id, friend_id, member_id, 'to-member', paid_cents,
  (updated_at at time zone 'Asia/Singapore')::date, created_by, updated_at
from money.friend_shares
where not is_deleted and paid_cents > 0 and member_id is not null;

update money.friend_shares
set settled_by = id
where not is_deleted and paid_cents >= owes_cents and member_id is not null;

alter table money.friend_shares enable trigger touch_updated_at;

create trigger adopt_typed_friend before insert or update of name on money.friend_shares
  for each row execute function money.adopt_typed_friend();
create trigger adopt_paid_total after insert or update of paid_cents on money.friend_shares
  for each row execute function money.adopt_paid_total();
-- Only for bills of the old app, which have no amount: the new one saves the shares itself.
create trigger move_friend_debts after update of owed_to on money.friend_bills
  for each row when (
    new.amount_cents is null and old.owed_to <> new.owed_to
  )
  execute function money.move_friend_debts();
