-- Money: settling remembers which bills it covered, and a scanned receipt can be shared with friends.
-- DECISION: friends on a receipt, one scan with a part in Us and a part with friends — ADR-0031
--
-- Additive, and the app that is live now keeps working: it never reads the new columns, and a
-- payment it records settles no bill, like a part payment.

-- Settling ----------------------------------------------------------------------------------------
alter table money.settlements
  add constraint settlements_household_key unique (id, household_id),
  -- Zero settles bills that cancel out.
  drop constraint settlements_amount_cents_check,
  add constraint settlements_amount_cents_check check (amount_cents >= 0);

alter table money.shared_expenses
  add column settled_by uuid,
  add foreign key (settled_by, household_id) references money.settlements (id, household_id);
create index shared_expenses_unsettled_idx
  on money.shared_expenses (household_id) where settled_by is null and not is_deleted;
comment on column money.shared_expenses.settled_by is
  'The payment that settled it. It stays settled when the bill is changed later.';

-- What the other person owes this one over every bill and payment; minus is the other way round.
create function money.us_balance(p_household uuid, p_member uuid) returns bigint
language sql stable security invoker set search_path = ''
as $$
  select coalesce((
    select sum(case when paid_by = p_member then other_owes_cents else -other_owes_cents end)
    from money.shared_expenses
    where household_id = p_household and not is_deleted
  ), 0)::bigint + coalesce((
    select sum(case p_member when from_id then amount_cents when to_id then -amount_cents else 0 end)
    from money.settlements
    where household_id = p_household and not is_deleted
  ), 0)::bigint;
$$;

-- Records a payment as the person saw it: what `p_from` owes `p_to` and, when it settles everything,
-- the bills on their screen. If either is not what is there now, nothing is saved.
create function money.settle_up(
  p_id uuid,
  p_household uuid,
  p_from uuid,
  p_to uuid,
  p_amount_cents bigint,
  p_settled_on date,
  p_note text,
  p_balance bigint,
  p_settles uuid[]
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  before money.settlements;
  unsettled uuid[];
begin
  -- Two phones settle one after the other.
  perform pg_advisory_xact_lock(hashtextextended('money.settle_up ' || p_household, 0));
  select * into before from money.settlements where id = p_id;
  if found then
    -- Sent again after the answer got lost. With anything else in it, it is not what was saved.
    return case
      when not before.is_deleted and before.from_id = p_from and before.to_id = p_to
        and before.amount_cents = p_amount_cents then 'saved'
      else 'changed-meanwhile'
    end;
  end if;
  if money.us_balance(p_household, p_to) <> p_balance then
    return 'changed-meanwhile';
  end if;
  if cardinality(p_settles) > 0 then
    select array_agg(id order by id) into unsettled
    from money.shared_expenses
    where household_id = p_household and settled_by is null and not is_deleted;
    if p_amount_cents <> p_balance
      or unsettled is distinct from (select array_agg(s order by s) from unnest(p_settles) s) then
      return 'changed-meanwhile';
    end if;
  end if;
  insert into money.settlements (id, household_id, from_id, to_id, amount_cents, settled_on, note)
  values (p_id, p_household, p_from, p_to, p_amount_cents, p_settled_on, p_note);
  update money.shared_expenses set settled_by = p_id where id = any (p_settles);
  return 'saved';
end;
$$;

-- Taking a payment back opens the bills it settled, also when the app from before this does it, which
-- only marks the payment.
create function money.open_settled_bills() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  update money.shared_expenses set settled_by = null where settled_by = new.id;
  return null;
end;
$$;
create trigger open_settled_bills after update of is_deleted on money.settlements
  for each row when (new.is_deleted and not old.is_deleted)
  execute function money.open_settled_bills();

create function money.undo_settlement(p_id uuid) returns text
language plpgsql security invoker set search_path = ''
as $$
begin
  update money.settlements
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where id = p_id and not is_deleted;
  if not found then
    return 'not-found';
  end if;
  return 'saved';
end;
$$;

-- Payments from before: one that left the two of them even settled every bill there was by then.
-- Any other is a part payment. The balance itself never changes, whatever this finds.
do $$
declare
  paid record;
  left_over bigint;
begin
  alter table money.shared_expenses disable trigger touch_updated_at;
  for paid in
    select * from money.settlements where not is_deleted order by created_at, id
  loop
    select coalesce((
      select sum(case when paid_by = paid.to_id then other_owes_cents else -other_owes_cents end)
      from money.shared_expenses
      where household_id = paid.household_id and not is_deleted and created_at <= paid.created_at
    ), 0) + coalesce((
      select sum(
        case paid.to_id when from_id then amount_cents when to_id then -amount_cents else 0 end)
      from money.settlements
      where household_id = paid.household_id and not is_deleted
        and (created_at, id) <= (paid.created_at, paid.id)
    ), 0) into left_over;
    if left_over = 0 then
      update money.shared_expenses
      set settled_by = paid.id
      where household_id = paid.household_id and not is_deleted and settled_by is null
        and created_at <= paid.created_at;
    end if;
  end loop;
  alter table money.shared_expenses enable trigger touch_updated_at;
end;
$$;

-- Scans -------------------------------------------------------------------------------------------
-- A receipt that friends are on. What the two of you share of it is one bill in Us, and what friends
-- and you owe each other is one friends' bill; both are worked out from this and point at it.
-- A receipt with only the two of you is a bill in Us with its items, as before.
create table money.scans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  spent_on date not null,
  description text not null check (char_length(description) between 1 and 200),
  paid_by uuid references auth.users (id),
  paid_by_friend uuid,
  service_percent numeric(4, 2) not null check (service_percent between 0 and 30),
  gst_percent numeric(4, 2) not null check (gst_percent between 0 and 30),
  present uuid[] not null check (cardinality(present) between 1 and 60),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint scans_household_key unique (id, household_id),
  constraint scans_one_payer check ((paid_by is null) <> (paid_by_friend is null)),
  foreign key (paid_by_friend, household_id) references money.friends (id, household_id)
);
create index scans_household_idx on money.scans (household_id) where not is_deleted;
comment on column money.scans.present is 'Who was there, friends and the two of you.';

create table money.scan_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  scan_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  -- Negative for a discount line.
  amount_cents bigint not null check (amount_cents <> 0),
  -- Who had it, friends and the two of you.
  had uuid[] not null check (cardinality(had) between 1 and 60),
  position integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (scan_id, household_id) references money.scans (id, household_id)
);
create index scan_items_scan_idx on money.scan_items (scan_id) where not is_deleted;

alter table money.shared_expenses
  add column scan_id uuid,
  add foreign key (scan_id, household_id) references money.scans (id, household_id);
create unique index shared_expenses_scan_key on money.shared_expenses (scan_id) where not is_deleted;
alter table money.friend_bills
  add column scan_id uuid,
  add foreign key (scan_id, household_id) references money.scans (id, household_id);
create unique index friend_bills_scan_key on money.friend_bills (scan_id) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array['scans', 'scan_items'] loop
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
end;
$$;
create policy members_insert on money.scans for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (paid_by is null or money.in_household(household_id, paid_by))
  );
create policy members_update on money.scans for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and (paid_by is null or money.in_household(household_id, paid_by))
  );
create policy members_insert on money.scan_items for insert to authenticated
  with check (core.is_household_member(household_id) and created_by = (select auth.uid()));
create policy members_update on money.scan_items for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id));

-- Takes away a scan's part in Us. It has the scan's own id when it was saved just before with only
-- the two of you on it, as an ordinary bill with items.
create function money.drop_scan_expense(p_scan uuid) returns void
language sql security invoker set search_path = ''
as $$
  update money.split_items
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where expense_id = p_scan and not is_deleted;
  update money.shared_expenses
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where (scan_id = p_scan or id = p_scan) and not is_deleted;
$$;

-- Takes away a scan's part with friends.
create function money.drop_scan_friends(p_scan uuid) returns void
language sql security invoker set search_path = ''
as $$
  update money.friend_shares s
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  from money.friend_bills b
  where b.scan_id = p_scan and not b.is_deleted and s.bill_id = b.id and not s.is_deleted;
  update money.friend_bills
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where scan_id = p_scan and not is_deleted;
$$;

-- Saves a scan with its part in Us and its part with friends, or nothing of it. A part that is null
-- is taken away. The bill in Us keeps its category, note and what settled it.
create function money.save_scan(
  p_scan jsonb, p_items jsonb, p_expense jsonb, p_bill jsonb, p_shares jsonb
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  scan money.scans := jsonb_populate_record(null::money.scans, p_scan);
  before money.scans;
  expense money.shared_expenses := jsonb_populate_record(null::money.shared_expenses, p_expense);
begin
  select * into before from money.scans where id = scan.id for update;
  if before.is_deleted then
    return 'not-found';
  end if;
  if before.id is null then
    insert into money.scans
      (id, household_id, spent_on, description, paid_by, paid_by_friend, service_percent,
       gst_percent, present, created_at)
    values
      (scan.id, scan.household_id, scan.spent_on, scan.description, scan.paid_by,
       scan.paid_by_friend, scan.service_percent, scan.gst_percent, scan.present, scan.created_at);
  else
    update money.scans
    set spent_on = scan.spent_on, description = scan.description, paid_by = scan.paid_by,
      paid_by_friend = scan.paid_by_friend, service_percent = scan.service_percent,
      gst_percent = scan.gst_percent, present = scan.present
    where id = scan.id;
  end if;

  update money.scan_items i
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where i.scan_id = scan.id and not i.is_deleted
    and not exists (
      select 1 from jsonb_populate_recordset(null::money.scan_items, p_items) kept
      where kept.id = i.id
    );
  update money.scan_items i
  set name = kept.name, amount_cents = kept.amount_cents, had = kept.had, position = kept.position
  from jsonb_populate_recordset(null::money.scan_items, p_items) kept
  where i.id = kept.id and i.scan_id = scan.id;
  insert into money.scan_items (id, household_id, scan_id, name, amount_cents, had, position)
  select added.id, scan.household_id, scan.id, added.name, added.amount_cents, added.had,
    added.position
  from jsonb_populate_recordset(null::money.scan_items, p_items) added
  where not exists (select 1 from money.scan_items i where i.id = added.id);

  if p_expense is null then
    perform money.drop_scan_expense(scan.id);
  else
    update money.shared_expenses
    set spent_on = expense.spent_on, description = expense.description,
      amount_cents = expense.amount_cents, paid_by = expense.paid_by,
      other_owes_cents = expense.other_owes_cents, service_percent = expense.service_percent,
      gst_percent = expense.gst_percent, other_owes_percent = null, scan_id = scan.id
    where id = expense.id and not is_deleted;
    if found then
      -- Saved just before with only the two of you on it: the scan has its items from now on.
      update money.split_items
      set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
      where expense_id = expense.id and not is_deleted;
    else
      insert into money.shared_expenses
        (id, household_id, spent_on, description, amount_cents, paid_by, other_owes_cents,
         service_percent, gst_percent, scan_id, created_at)
      values
        (expense.id, scan.household_id, expense.spent_on, expense.description,
         expense.amount_cents, expense.paid_by, expense.other_owes_cents, expense.service_percent,
         expense.gst_percent, scan.id, expense.created_at);
    end if;
  end if;

  if p_bill is null then
    perform money.drop_scan_friends(scan.id);
  else
    if money.save_friend_bill(p_bill, p_shares) <> 'saved' then
      raise exception 'money: the friends'' part of scan % is gone', scan.id;
    end if;
    update money.friend_bills set scan_id = scan.id where id = (p_bill ->> 'id')::uuid;
  end if;
  return 'saved';
end;
$$;

-- Deletes a scan with both its parts. Payments stay as they are.
create function money.delete_scan(p_id uuid) returns text
language plpgsql security invoker set search_path = ''
as $$
begin
  update money.scans
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where id = p_id and not is_deleted;
  if not found then
    return 'not-found';
  end if;
  update money.scan_items
  set is_deleted = true, deleted_at = now(), deleted_by = (select auth.uid())
  where scan_id = p_id and not is_deleted;
  perform money.drop_scan_expense(p_id);
  perform money.drop_scan_friends(p_id);
  return 'saved';
end;
$$;

do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'money.us_balance(uuid, uuid)',
    'money.settle_up(uuid, uuid, uuid, uuid, bigint, date, text, bigint, uuid[])',
    'money.undo_settlement(uuid)',
    'money.open_settled_bills()',
    'money.drop_scan_expense(uuid)',
    'money.drop_scan_friends(uuid)',
    'money.save_scan(jsonb, jsonb, jsonb, jsonb, jsonb)',
    'money.delete_scan(uuid)'
  ]::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;
