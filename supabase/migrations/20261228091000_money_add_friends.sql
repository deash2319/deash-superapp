-- Money: money to collect from friends. Either of you logs a bill, whoever paid it is owed, and
-- each friend's name is typed in with what they owe and what they have paid so far.
-- DECISION: friends' debts are kept apart from what the two of you owe each other — ADR-0023
-- Additive: two new tables; the app that is live now never reads them.

-- One thing friends are paying back, such as a dinner. `owed_to` is the one of you who paid.
create table money.friend_bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owed_to uuid not null default auth.uid() references auth.users (id),
  spent_on date not null,
  description text not null check (char_length(description) between 1 and 200),
  note text check (char_length(note) <= 200),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint friend_bills_household_key unique (id, household_id)
);
create index friend_bills_household_idx
  on money.friend_bills (household_id, spent_on) where not is_deleted;

-- One friend on a bill. `paid_cents` is everything they have paid so far, set as a whole rather
-- than added to, so saving the same payment twice changes nothing. It may pass what they owe.
create table money.friend_shares (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  bill_id uuid not null,
  name text not null check (char_length(name) between 1 and 40),
  owes_cents bigint not null check (owes_cents > 0),
  paid_cents bigint not null default 0 check (paid_cents >= 0),
  position integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (bill_id, household_id) references money.friend_bills (id, household_id)
);
create index friend_shares_bill_idx on money.friend_shares (bill_id) where not is_deleted;

do $$
declare
  t text;
begin
  foreach t in array array['friend_bills', 'friend_shares'] loop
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

create policy members_insert on money.friend_bills for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.in_household(household_id, owed_to)
  );
create policy members_update on money.friend_bills for update to authenticated
  using (core.is_household_member(household_id))
  with check (
    core.is_household_member(household_id)
    and money.in_household(household_id, owed_to)
  );

create policy members_insert on money.friend_shares for insert to authenticated
  with check (core.is_household_member(household_id) and created_by = (select auth.uid()));
create policy members_update on money.friend_shares for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id));
