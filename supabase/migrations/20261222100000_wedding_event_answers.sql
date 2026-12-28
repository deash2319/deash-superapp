-- Church and dinner are answered apart: someone can come to one and not the other. Also the dinner
-- waitlist's order, and a reply-by date of one's own for people invited later than the rest.
-- DECISION: two explicit answers per guest (church_*, dinner_*) rather than an events table: church
--           and dinner are a fixed pair, like attends_church and attends_dinner — ADR-0020
-- DECISION: additive first. rsvp, check_back_on and the four-argument save_rsvp stay until the app
--           that uses them is replaced; a later migration drops them (04-engineering-standards)
-- DECISION: a person on the dinner waitlist is held: their code doesn't open the page and their group
--           doesn't see them, until they are moved in, made church only, or messaged — ADR-0020

alter table wedding.guests
  add column church_rsvp text not null default 'waiting'
    check (church_rsvp in ('waiting', 'yes', 'no', 'maybe')),
  add column church_check_back_on date,
  add column dinner_rsvp text not null default 'waiting'
    check (dinner_rsvp in ('waiting', 'yes', 'no', 'maybe')),
  add column dinner_check_back_on date,
  add column reply_by date,
  add column waitlist_position integer check (waitlist_position >= 0),
  add constraint guests_church_check_back_only_maybe
    check (church_check_back_on is null or church_rsvp = 'maybe'),
  add constraint guests_dinner_check_back_only_maybe
    check (dinner_check_back_on is null or dinner_rsvp = 'maybe');

comment on column wedding.guests.reply_by is
  'Their own reply-by date, for people invited later; null uses settings.reply_by.';
comment on column wedding.guests.waitlist_position is
  'Order on the dinner waitlist (dinner_undecided), lowest first; null goes last.';

-- The one answer given so far counts for each event they are invited to.
update wedding.guests
set church_rsvp = case when attends_church then rsvp else 'waiting' end,
    church_check_back_on = case when attends_church then check_back_on end,
    dinner_rsvp = case when attends_dinner then rsvp else 'waiting' end,
    dinner_check_back_on = case when attends_dinner then check_back_on end
where rsvp <> 'waiting';

-- Null for answers given before church and dinner were split.
alter table wedding.rsvp_answers
  add column event text check (event in ('church', 'dinner'));

-- As before, and a held person's code opens nothing.
create or replace function wedding_public.open_session(p_code text, p_client_hash text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_guest wedding.guests;
  v_token text;
begin
  if coalesce(p_client_hash, '') = '' then
    raise exception using errcode = 'P0001', message = 'invalid-input';
  end if;

  if (select count(*) from wedding.code_attempts
      where client_hash = p_client_hash and not ok and tried_at > now() - interval '15 minutes') >= 10 then
    raise exception using errcode = 'P0001', message = 'rate-limited';
  end if;
  -- The publishable key is public, so a caller can make up client hashes: 200 wrong codes from
  -- everyone together in 15 minutes and the door shuts for all. This also caps how fast
  -- code_attempts can grow.
  if (select count(*) from wedding.code_attempts
      where not ok and tried_at > now() - interval '15 minutes') >= 200 then
    raise exception using errcode = 'P0001', message = 'rate-limited';
  end if;

  select g.* into v_guest
  from wedding.guests g
  join wedding.invites i on i.id = g.invite_id and not i.is_deleted
  where lower(g.code) = lower(btrim(coalesce(p_code, ''))) and not g.is_deleted
    and not (g.dinner_undecided and g.message_sent_at is null);

  insert into wedding.code_attempts (client_hash, ok) values (p_client_hash, v_guest.id is not null);
  if v_guest.id is null then
    return null;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into wedding.guest_sessions (household_id, guest_id, token_hash, expires_at)
  values (v_guest.household_id, v_guest.id, encode(extensions.digest(v_token, 'sha256'), 'hex'),
          now() + interval '180 days');
  return v_token;
end;
$$;

-- As before, with an answer per event. Someone at church only is shown nothing about dinner.
create or replace function wedding_public.page(p_token text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
  v_dietary_live boolean;
  v_at_dinner boolean;
  v_last_visit timestamptz;
  v_page jsonb;
begin
  select * into v_me from wedding_public._me(p_token);
  if v_me.guest_id is null then
    return null;
  end if;

  select exists (select 1 from wedding.page_sections
                 where household_id = v_me.household_id and key = 'dietary' and status = 'live'
                   and not is_deleted)
  into v_dietary_live;

  -- Someone invited to church only never sees that others are invited to dinner.
  select attends_dinner into v_at_dinner from wedding.guests where id = v_me.guest_id;

  select max(visited_at) into v_last_visit
  from wedding.visits where guest_id = v_me.guest_id and not is_deleted;

  select jsonb_build_object(
    'me', (
      select jsonb_build_object(
        'id', g.id,
        'name', g.name,
        'greeting', (select p.value from wedding.guest_placeholders p
                     where p.guest_id = g.id and p.key = 'greeting' and not p.is_deleted),
        'howWeKnow', (select p.value from wedding.guest_placeholders p
                      where p.guest_id = g.id and p.key = 'how_we_know' and not p.is_deleted),
        'lastVisitAt', v_last_visit,
        -- What I last answered for each person, as of my last visit.
        'lastAnswers', coalesce((
          select jsonb_agg(jsonb_build_object('guestId', a.guest_id, 'name', a.name, 'event', a.event,
                                              'rsvp', a.rsvp, 'checkBackOn', a.check_back_on)
                           order by a.position, a.event)
          from (
            select distinct on (r.guest_id, r.event) r.guest_id, r.event, og.name, og.position, r.rsvp,
                   r.check_back_on
            from wedding.rsvp_answers r
            join wedding.guests og on og.id = r.guest_id and not og.is_deleted
            where r.answered_by = g.id and og.invite_id = g.invite_id and not r.is_deleted
              and r.event is not null and (r.event = 'church' or v_at_dinner)
              and (v_last_visit is null or r.answered_at <= v_last_visit)
            order by r.guest_id, r.event, r.answered_at desc
          ) a), '[]'::jsonb))
      from wedding.guests g where g.id = v_me.guest_id),
    'group', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', g.id,
          'name', g.name,
          'attendsChurch', g.attends_church,
          'attendsDinner', g.attends_dinner and v_at_dinner,
          'churchRsvp', g.church_rsvp,
          'churchCheckBackOn', g.church_check_back_on,
          'dinnerRsvp', case when v_at_dinner then g.dinner_rsvp else 'waiting' end,
          'dinnerCheckBackOn', case when v_at_dinner then g.dinner_check_back_on end,
          'replyBy', coalesce(g.reply_by, (select s.reply_by from wedding.settings s
                                           where s.household_id = v_me.household_id and not s.is_deleted)),
          -- The two old keys stay until the app that reads them is replaced (cleanup migration).
          'rsvp', g.rsvp,
          'checkBackOn', g.check_back_on,
          'answeredAt', g.answered_at,
          'answeredByName', (select b.name from wedding.guests b where b.id = g.answered_by))
        || case when v_dietary_live
             then jsonb_build_object('dietary', to_jsonb(g.dietary), 'dietaryOther', g.dietary_other)
             else '{}'::jsonb end
        order by g.position, g.created_at)
      from wedding.guests g
      where g.invite_id = v_me.invite_id and not g.is_deleted
        and (g.id = v_me.guest_id or not (g.dinner_undecided and g.message_sent_at is null))), '[]'::jsonb),
    'songs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'url', s.url, 'title', s.title, 'artist', s.artist,
        'byName', g.name, 'mine', s.guest_id = v_me.guest_id) order by s.created_at)
      from wedding.songs s
      join wedding.guests g on g.id = s.guest_id and not g.is_deleted
      where g.invite_id = v_me.invite_id and not s.is_deleted), '[]'::jsonb),
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', p.key, 'status', p.status, 'title', p.title, 'body', p.body, 'liveFrom', p.live_from)
        order by p.key)
      from wedding.page_sections p
      where p.household_id = v_me.household_id and p.status <> 'hidden' and not p.is_deleted
        and (p.key <> 'songs' or v_at_dinner)), '[]'::jsonb),
    'story', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', m.title, 'happenedOn', m.happened_on, 'body', m.body, 'photoPath', m.photo_path)
        order by m.position, m.created_at)
      from wedding.story_moments m
      where m.household_id = v_me.household_id and not m.is_deleted), '[]'::jsonb),
    'wedding', (
      select jsonb_build_object('date', s.wedding_date, 'replyBy', s.reply_by, 'today', wedding_public._today())
      from wedding.settings s where s.household_id = v_me.household_id and not s.is_deleted))
  into v_page;

  insert into wedding.visits (household_id, guest_id) values (v_me.household_id, v_me.guest_id);
  update wedding.guest_sessions set last_seen_at = now() where id = v_me.session_id;
  return v_page;
end;
$$;

-- The old answer for both events, still called by the app that is live until the next deploy.
create or replace function wedding_public.save_rsvp(p_token text, p_guest_id uuid, p_rsvp text, p_check_back_on date)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
  v_target wedding.guests;
  v_reply_by date;
  v_check_back date;
begin
  select * into v_me from wedding_public._me(p_token);
  if v_me.guest_id is null then
    raise exception using errcode = 'P0001', message = 'signed-out';
  end if;
  if p_rsvp is null or p_rsvp not in ('yes', 'no', 'maybe') then
    raise exception using errcode = 'P0001', message = 'invalid-input';
  end if;

  select reply_by into v_reply_by
  from wedding.settings where household_id = v_me.household_id and not is_deleted;
  if v_reply_by is not null and wedding_public._today() > v_reply_by then
    raise exception using errcode = 'P0001', message = 'rsvp-closed';
  end if;

  select * into v_target from wedding.guests
  where id = p_guest_id and invite_id = v_me.invite_id and not is_deleted;
  if v_target.id is null then
    raise exception using errcode = 'P0001', message = 'not-in-group';
  end if;
  if not v_target.attends_church and not v_target.attends_dinner then
    raise exception using errcode = 'P0001', message = 'not-invited';
  end if;

  v_check_back := case when p_rsvp = 'maybe' and p_check_back_on is not null
                       then date_trunc('month', p_check_back_on)::date end;

  update wedding.guests
  set rsvp = p_rsvp, check_back_on = v_check_back, answered_at = now(), answered_by = v_me.guest_id,
      church_rsvp = case when attends_church then p_rsvp else church_rsvp end,
      church_check_back_on = case when attends_church then v_check_back else church_check_back_on end,
      dinner_rsvp = case when attends_dinner then p_rsvp else dinner_rsvp end,
      dinner_check_back_on = case when attends_dinner then v_check_back else dinner_check_back_on end
  where id = v_target.id;

  insert into wedding.rsvp_answers
    (household_id, guest_id, answered_by, rsvp, check_back_on, dietary, dietary_other)
  values
    (v_me.household_id, v_target.id, v_me.guest_id, p_rsvp, v_check_back, v_target.dietary,
     v_target.dietary_other);
end;
$$;

-- Answers yes, no or maybe to one event for anyone in the token's group, until that person's
-- reply-by date. A dinner maybe can't check back after it, because someone on the waitlist may be
-- waiting for the seat. A dinner no gives up the seat.
create function wedding_public.save_rsvp(
  p_token text, p_guest_id uuid, p_event text, p_rsvp text, p_check_back_on date)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
  v_target wedding.guests;
  v_reply_by date;
  v_check_back date;
begin
  select * into v_me from wedding_public._me(p_token);
  if v_me.guest_id is null then
    raise exception using errcode = 'P0001', message = 'signed-out';
  end if;
  if p_event is null or p_event not in ('church', 'dinner')
     or p_rsvp is null or p_rsvp not in ('yes', 'no', 'maybe') then
    raise exception using errcode = 'P0001', message = 'invalid-input';
  end if;

  select * into v_target from wedding.guests
  where id = p_guest_id and invite_id = v_me.invite_id and not is_deleted
    and (id = v_me.guest_id or not (dinner_undecided and message_sent_at is null));
  if v_target.id is null then
    raise exception using errcode = 'P0001', message = 'not-in-group';
  end if;
  if (p_event = 'church' and not v_target.attends_church)
     or (p_event = 'dinner' and not (v_target.attends_dinner and exists (
           select 1 from wedding.guests where id = v_me.guest_id and attends_dinner))) then
    raise exception using errcode = 'P0001', message = 'not-invited';
  end if;

  select coalesce(v_target.reply_by, (select reply_by from wedding.settings
                                      where household_id = v_me.household_id and not is_deleted))
  into v_reply_by;
  if v_reply_by is not null and wedding_public._today() > v_reply_by then
    raise exception using errcode = 'P0001', message = 'rsvp-closed';
  end if;

  v_check_back := case when p_rsvp = 'maybe' and p_check_back_on is not null
                       then date_trunc('month', p_check_back_on)::date end;
  if p_event = 'dinner' and v_check_back > v_reply_by then
    raise exception using errcode = 'P0001', message = 'invalid-input';
  end if;

  if p_event = 'church' then
    update wedding.guests
    set church_rsvp = p_rsvp, church_check_back_on = v_check_back,
        answered_at = now(), answered_by = v_me.guest_id
    where id = v_target.id;
  else
    update wedding.guests
    set dinner_rsvp = p_rsvp, dinner_check_back_on = v_check_back,
        table_id = case when p_rsvp = 'no' then null else table_id end,
        seated_at = case when p_rsvp = 'no' then null else seated_at end,
        answered_at = now(), answered_by = v_me.guest_id
    where id = v_target.id;
  end if;

  insert into wedding.rsvp_answers
    (household_id, guest_id, answered_by, event, rsvp, check_back_on, dietary, dietary_other)
  values
    (v_me.household_id, v_target.id, v_me.guest_id, p_event, p_rsvp, v_check_back, v_target.dietary,
     v_target.dietary_other);
end;
$$;

revoke all on function wedding_public.save_rsvp(text, uuid, text, text, date)
  from public, anon, authenticated;
grant execute on function wedding_public.save_rsvp(text, uuid, text, text, date) to anon;
