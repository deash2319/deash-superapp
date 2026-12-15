-- Our Hub's Ask keeps its conversations: one session per chat, its messages in order, and one
-- run per attempt at an answer so a failure can be looked into later. It lives in `core` because
-- Ask belongs to Our Hub, not to one app, and `core` is already exposed in the Data API.
-- DECISION: each person's chats are private to them, like Money's Mine rows — ADR-0014, ADR-0008
-- DECISION: deletes are soft; `authenticated` has no DELETE — ADR-0003

create table core.assistant_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  -- The first question, cut short, until the person renames the chat.
  title text not null check (char_length(btrim(title)) between 1 and 80),
  title_source text not null default 'first_question'
    check (title_source in ('first_question', 'person')),
  -- The asker's time zone when the chat started, so dates in old answers can be read later.
  time_zone text not null check (char_length(time_zone) between 1 and 64),
  -- Kept by the trigger below, so the list of chats needs no count or join.
  message_count integer not null default 0 check (message_count >= 0),
  last_message_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  -- Lets messages and runs point at (session, owner), so they can only join their owner's chat.
  constraint assistant_sessions_owner_key unique (id, owner_id)
);

-- The chat list: one person's live chats, most recent first.
create index assistant_sessions_list_idx
  on core.assistant_sessions (owner_id, last_message_at desc) where not is_deleted;

create table core.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  session_id uuid not null,
  -- 1, 2, 3… within the chat; the unique key keeps two saves from taking the same place.
  position integer not null check (position >= 1),
  role text not null check (role in ('user', 'assistant')),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  -- An answer names the question it answers; a question names nothing.
  reply_to_id uuid,
  -- The reads behind an answer, shown under it: [{ "id": "aligner.today", "label": "…" }].
  looked jsonb not null default '[]'::jsonb check (jsonb_typeof(looked) = 'array'),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint assistant_messages_session_fkey
    foreign key (session_id, owner_id) references core.assistant_sessions (id, owner_id),
  constraint assistant_messages_position_key unique (session_id, position),
  -- Same trick as sessions: answers and runs can only point at their owner's messages.
  constraint assistant_messages_owner_key unique (id, owner_id),
  constraint assistant_messages_reply_to_fkey
    foreign key (reply_to_id, owner_id) references core.assistant_messages (id, owner_id),
  constraint assistant_messages_answer_has_question
    check ((role = 'assistant') = (reply_to_id is not null))
);

create table core.assistant_runs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references core.households (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  session_id uuid not null,
  question_id uuid not null,
  -- Set only when the run produced an answer.
  answer_id uuid,
  status text not null
    check (status in ('answered', 'not-configured', 'rate-limited', 'failed')),
  -- Which of the two AI calls failed, when one did.
  failed_step text check (failed_step in ('plan', 'answer')),
  -- The AI helper's reason, for diagnosis only; never shown to the person as is.
  error_detail text check (char_length(error_detail) <= 1000),
  -- Which prompt wording was used, so answers can be compared after the prompts change.
  prompt_version text not null check (char_length(prompt_version) between 1 and 40),
  -- The read ids the AI asked for, as it sent them, and the ones actually run.
  planned_reads text[] not null default '{}',
  used_reads text[] not null default '{}',
  -- One entry per read run: { "id", "ok", "chars", "cut", "ms" }. What the read returned is
  -- never stored: it can hold the other person's data or Money's private rows.
  read_results jsonb not null default '[]'::jsonb check (jsonb_typeof(read_results) = 'array'),
  plan_ms integer check (plan_ms >= 0),
  reads_ms integer check (reads_ms >= 0),
  answer_ms integer check (answer_ms >= 0),
  total_ms integer not null check (total_ms >= 0),
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint assistant_runs_session_fkey
    foreign key (session_id, owner_id) references core.assistant_sessions (id, owner_id),
  constraint assistant_runs_question_fkey
    foreign key (question_id, owner_id) references core.assistant_messages (id, owner_id),
  constraint assistant_runs_answer_fkey
    foreign key (answer_id, owner_id) references core.assistant_messages (id, owner_id),
  constraint assistant_runs_answered_has_answer
    check ((status = 'answered') = (answer_id is not null)),
  constraint assistant_runs_failure_has_step
    check ((status = 'answered') = (failed_step is null))
);

-- A chat's attempts in order, and the failed ones across all chats when something goes wrong.
create index assistant_runs_session_idx on core.assistant_runs (session_id, created_at);
create index assistant_runs_failed_idx
  on core.assistant_runs (owner_id, created_at desc) where status <> 'answered';

-- Each new message moves its chat to the top of the list and adds to its count. Security
-- invoker: it runs as the person saving, and only the chat's owner can change the chat.
create function core.assistant_count_message() returns trigger
language plpgsql set search_path = '' as $$
begin
  update core.assistant_sessions
    set message_count = message_count + 1,
        last_message_at = new.created_at
    where id = new.session_id;
  return new;
end;
$$;

create trigger count_message after insert on core.assistant_messages
  for each row execute function core.assistant_count_message();

do $$
declare
  t text;
begin
  foreach t in array array['assistant_sessions', 'assistant_messages', 'assistant_runs'] loop
    execute format(
      'create trigger touch_updated_at before update on core.%I
         for each row execute function core.touch_updated_at()', t);
    execute format('alter table core.%I enable row level security', t);
    -- Private rows (ADR-0008): only the owner, while still in the household.
    execute format(
      'create policy owner_select on core.%I for select to authenticated
         using (owner_id = (select auth.uid()) and core.is_household_member(household_id))', t);
    execute format(
      'create policy owner_insert on core.%I for insert to authenticated
         with check (
           owner_id = (select auth.uid())
           and created_by = (select auth.uid())
           and core.is_household_member(household_id)
         )', t);
    execute format(
      'create policy owner_update on core.%I for update to authenticated
         using (owner_id = (select auth.uid()) and core.is_household_member(household_id))
         with check (owner_id = (select auth.uid()) and core.is_household_member(household_id))',
      t);
    execute format('grant select, insert, update on core.%I to authenticated', t);
    execute format('grant all on core.%I to service_role', t);
  end loop;
end;
$$;

revoke execute on function core.assistant_count_message() from public;
