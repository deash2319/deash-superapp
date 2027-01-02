-- Money: shared bills are sorted in the background (ADR-0033).
-- Additive, and harmless while the app from before this is live: its bills are saved as before, and
-- the call for a new one finds no page there. The hourly check takes those up once the new app is out.

alter table money.shared_expenses
  add column category_set_by text check (category_set_by in ('person', 'auto')),
  add column sort_tries smallint check (sort_tries between 0 and 3),
  add column sort_tried_at timestamptz;
comment on column money.shared_expenses.category_set_by is
  'Who chose, or cleared, its category. Null while nobody has, and on bills from before this was kept.';
comment on column money.shared_expenses.sort_tries is
  'How often sorting was tried. Null when it is not to be sorted: filed, cleared, asked about without an answer, or from before this.';

-- What you both taught it: bills that start with these words go in this category.
create table money.shared_category_rules (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  match text not null check (char_length(match) between 1 and 200 and match = lower(match)),
  category_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  foreign key (category_id, household_id) references money.categories (id, household_id)
);
create unique index shared_category_rules_live_key
  on money.shared_category_rules (household_id, match) where not is_deleted;
create trigger touch_updated_at before update on money.shared_category_rules
  for each row execute function core.touch_updated_at();

alter table money.shared_category_rules enable row level security;
-- No DELETE grant: repositories set is_deleted instead.
grant select, insert, update on money.shared_category_rules to authenticated;
grant all on money.shared_category_rules to service_role;
create policy members_select on money.shared_category_rules for select to authenticated
  using (core.is_household_member(household_id));
create policy members_insert on money.shared_category_rules for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and money.is_shared_category(category_id)
  );
create policy members_update on money.shared_category_rules for update to authenticated
  using (core.is_household_member(household_id))
  with check (core.is_household_member(household_id) and money.is_shared_category(category_id));

-- Keeps who filed a bill. The app never says it: whatever changes a category is a person, except
-- `money.file_bill` below, which says 'auto' in the same change.
create function money.note_category() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.category_set_by := case when new.category_id is not null then 'person' end;
    new.sort_tries := case when new.category_id is null then 0 end;
    new.sort_tried_at := null;
  elsif new.category_id is distinct from old.category_id then
    if new.category_set_by is not distinct from old.category_set_by then
      new.category_set_by := 'person';
    end if;
    new.sort_tries := null;
  elsif new.description is distinct from old.description and new.category_id is null
    and new.category_set_by is null and old.sort_tried_at is not null then
    -- It was asked about by another name, such as one with a typing mistake. A bill from before this
    -- was never tried, and stays as it is.
    new.sort_tries := 0;
    new.sort_tried_at := null;
  end if;
  return new;
end;
$$;
create trigger note_category before insert or update of category_id, description on money.shared_expenses
  for each row execute function money.note_category();

-- Whether a bill is to be sorted now: never tried, or not in the last half hour. A run that is still
-- going is then not started again by the next new bill, and the hourly check takes what failed.
create function money.is_to_sort(bill money.shared_expenses) returns boolean
language sql stable security invoker set search_path = ''
as $$
  select bill.category_id is null and bill.sort_tries < 3 and not bill.is_deleted
    and (bill.sort_tried_at is null or bill.sort_tried_at < now() - interval '30 minutes');
$$;

create function money.has_bills_to_sort() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (select 1 from money.shared_expenses e where money.is_to_sort(e));
$$;

-- Hands out the oldest bills that wait, and counts the try. Two runs at once never get the same one.
create function money.take_bills_to_sort(p_limit integer)
returns table (id uuid, household_id uuid, description text)
language sql security invoker set search_path = ''
as $$
  update money.shared_expenses e
  set sort_tries = e.sort_tries + 1, sort_tried_at = now()
  from (
    select b.id from money.shared_expenses b
    where money.is_to_sort(b)
    order by b.created_at
    limit p_limit
    for update skip locked
  ) due
  where e.id = due.id
  returning e.id, e.household_id, e.description;
$$;

-- Files a bill that is still blank and still says what the sorting read. Without a category it is
-- left needing one and not asked about again. Answers whether it did.
create function money.file_bill(p_id uuid, p_description text, p_category uuid) returns boolean
language plpgsql security invoker set search_path = ''
as $$
begin
  update money.shared_expenses e
  set category_id = p_category,
    category_set_by = case when p_category is not null then 'auto' end,
    sort_tries = null
  where e.id = p_id and e.category_id is null and e.sort_tries is not null and not e.is_deleted
    and e.description = p_description
    and (p_category is null or exists (
      select 1 from money.categories c
      where c.id = p_category and c.household_id = e.household_id
        and c.owner_id is null and not c.is_deleted
    ));
  return found;
end;
$$;

-- Calls the app once a new bill is saved. Definer, as the call reads the secret in the vault. The
-- call goes out after the save is done, and whatever goes wrong with it, the save stands.
create function money.ask_to_sort() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform core.call_cron_route('/api/cron/money-sort-bills');
  return null;
exception when others then
  raise log 'money: could not ask for a bill to be sorted: %', sqlerrm;
  return null;
end;
$$;
create trigger ask_to_sort after insert on money.shared_expenses
  for each row when (new.sort_tries = 0 and not new.is_deleted)
  execute function money.ask_to_sort();
create trigger ask_to_sort_again after update of description on money.shared_expenses
  for each row when (
    new.description is distinct from old.description and new.sort_tries = 0 and not new.is_deleted
  )
  execute function money.ask_to_sort();

-- Only the job, as the service role, sorts; the schedule runs as the database owner.
revoke execute on function
  money.note_category(), money.is_to_sort(money.shared_expenses), money.has_bills_to_sort(),
  money.take_bills_to_sort(integer), money.file_bill(uuid, text, uuid), money.ask_to_sort()
  from public, anon, authenticated;
grant execute on function
  money.is_to_sort(money.shared_expenses), money.has_bills_to_sort(),
  money.take_bills_to_sort(integer), money.file_bill(uuid, text, uuid)
  to service_role;

-- To undo: drop the triggers ask_to_sort and ask_to_sort_again, and `select cron.unschedule('money-sort-bills')`.
select cron.schedule(
  'money-sort-bills',
  '17 * * * *',
  $$select core.call_cron_route('/api/cron/money-sort-bills') where money.has_bills_to_sort()$$
);
