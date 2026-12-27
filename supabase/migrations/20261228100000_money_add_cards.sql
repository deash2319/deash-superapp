-- Money's Cards tab: the cards each of you holds, their expiry, when to ask for the annual fee
-- to be waived, when to check the bill was paid, the bank's terms, and which merchant category
-- codes (MCCs) earn or do not earn rewards.
-- Both of you see every card, so you can help each other keep track (Deon, 27 Dec). Only the
-- card's holder adds, changes or removes it and its MCC lists; either of you can tick a check off.
-- Additive only: three new tables, no change to existing ones.
-- DECISION: never a card number or security code, only the last four digits — Deon, 14 Dec
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003

create table money.cards (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  -- Who holds the card.
  owner_id uuid not null default auth.uid() references auth.users (id),
  name text not null check (char_length(name) between 1 and 40),
  issuer text check (char_length(issuer) between 1 and 40),
  last_four text check (last_four ~ '^[0-9]{4}$'),
  reward_type text not null default 'cashback'
    check (reward_type in ('cashback', 'miles', 'points', 'none')),
  -- The month and year printed on the card; it works until that month ends.
  expiry_month smallint check (expiry_month between 1 and 12),
  expiry_year smallint check (expiry_year between 2000 and 2100),
  -- The day each year to ask for the annual fee to be waived. 29 February falls on the 28th
  -- in other years.
  fee_check_month smallint check (fee_check_month between 1 and 12),
  fee_check_day smallint check (fee_check_day between 1 and 31),
  -- The day each month to check the bill was paid; a shorter month uses its last day.
  bill_check_day smallint check (bill_check_day between 1 and 31),
  terms_url text check (char_length(terms_url) <= 500 and terms_url ~ '^https://[^\s]+$'),
  terms_notes text check (char_length(terms_notes) <= 2000),
  terms_checked_on date,
  notes text check (char_length(notes) <= 500),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint cards_household_key unique (id, household_id),
  constraint cards_expiry_whole check ((expiry_month is null) = (expiry_year is null)),
  constraint cards_fee_check_whole check ((fee_check_month is null) = (fee_check_day is null)),
  constraint cards_fee_check_real_day check (
    fee_check_day is null or fee_check_day <= case
      when fee_check_month = 2 then 29
      when fee_check_month in (4, 6, 9, 11) then 30
      else 31
    end
  )
);
create index cards_household_idx on money.cards (household_id) where not is_deleted;

-- A card's whitelist (earns) and blacklist (excluded): one code, or a run of codes.
create table money.card_mcc_rules (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  card_id uuid not null,
  list text not null check (list in ('earns', 'excluded')),
  mcc_from smallint not null check (mcc_from between 0 and 9999),
  mcc_to smallint not null check (mcc_to between 0 and 9999),
  note text check (char_length(note) <= 120),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (card_id, household_id) references money.cards (id, household_id),
  constraint card_mcc_rules_in_order check (mcc_from <= mcc_to)
);
create unique index card_mcc_rules_live_key
  on money.card_mcc_rules (card_id, list, mcc_from, mcc_to) where not is_deleted;

-- A check someone ticked off: the bill for a month, the fee for a year, a card's expiry.
-- Undoing a tick soft-deletes the row, and ticking again adds a new one.
create table money.card_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  card_id uuid not null,
  kind text not null check (kind in ('bill', 'fee', 'expiry')),
  -- YYYY-MM for a bill or an expiry, YYYY for an annual fee.
  period text not null,
  done_by uuid not null default auth.uid() references auth.users (id),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (card_id, household_id) references money.cards (id, household_id),
  constraint card_checks_period_fits check (
    (kind = 'fee' and period ~ '^[0-9]{4}$')
    or (kind in ('bill', 'expiry') and period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
  )
);
-- One live tick per check, so two taps, or both of you at once, tick it once.
create unique index card_checks_live_key
  on money.card_checks (card_id, kind, period) where not is_deleted;

-- A tick can only be undone, not turned into another check or someone else's.
create function money.keep_card_check() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.card_id is distinct from old.card_id or new.kind is distinct from old.kind
    or new.period is distinct from old.period or new.done_by is distinct from old.done_by
    or new.household_id is distinct from old.household_id then
    raise exception 'a card check can only be undone' using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['cards', 'card_mcc_rules', 'card_checks'] loop
    execute format(
      'create trigger touch_updated_at before update on money.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table money.%I enable row level security', t);
    -- No DELETE grant: repositories set is_deleted instead.
    execute format('grant select, insert, update on money.%I to authenticated', t);
    execute format('grant all on money.%I to service_role', t);
    -- Both of you see every card, its lists and its checks.
    execute format(
      'create policy members_select on money.%I for select to authenticated
         using (core.is_household_member(household_id))', t);
  end loop;
end;
$$;

create trigger keep_card_check before update on money.card_checks
  for each row execute function money.keep_card_check();

-- Whether a live card is held by the person signed in. Runs as the caller, who can read every
-- card in their household, so it needs no extra rights.
create function money.is_own_card(card uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from money.cards c
    where c.id = card and c.owner_id = (select auth.uid()) and not c.is_deleted
  );
$$;

-- Whether a card is live, so nobody ticks a check on a removed card.
create function money.is_live_card(card uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from money.cards c where c.id = card and not c.is_deleted);
$$;

-- Cards: only the holder adds, changes or removes one, and never for someone else.
create policy owner_insert on money.cards for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and created_by = (select auth.uid())
    and core.is_household_member(household_id)
  );
create policy owner_update on money.cards for update to authenticated
  using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
  with check (owner_id = (select auth.uid()) and core.is_household_member(household_id));

-- MCC lists: only the card's holder changes them.
create policy owner_insert on money.card_mcc_rules for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.is_own_card(card_id)
  );
create policy owner_update on money.card_mcc_rules for update to authenticated
  using (core.is_household_member(household_id) and money.is_own_card(card_id))
  with check (core.is_household_member(household_id) and money.is_own_card(card_id));

-- Checks: either of you ticks one off, in your own name, or undoes a tick.
create policy members_insert on money.card_checks for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and done_by = (select auth.uid())
    and money.is_live_card(card_id)
  );
create policy members_update on money.card_checks for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id));

revoke execute on function money.is_own_card(uuid), money.is_live_card(uuid) from public;
grant execute on function money.is_own_card(uuid), money.is_live_card(uuid)
  to authenticated, service_role;

comment on table money.cards is
  'Cards each person holds: never the card number or security code, only the last four digits.';
