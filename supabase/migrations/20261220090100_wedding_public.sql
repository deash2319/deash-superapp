-- Wedding guest page, part 2: the only way in for people without an account.
-- DECISION: guests reach wedding data only through these security-definer functions, which only
--           `anon` may run; `anon` has no table grants — ADR-0018
-- DECISION: a code opens a session whose random token is kept hashed; every function resolves the
--           token first and touches only that guest's group — ADR-0018
-- Errors are raised with errcode P0001 and a short key the app maps to copy.

create schema wedding_public;
revoke all on schema wedding_public from public;
grant usage on schema wedding_public to anon;

-- The guest a token belongs to, or no row for a bad, expired or closed token, or a removed guest
-- or group. Internal: anon cannot run it.
create function wedding_public._me(p_token text)
returns table (guest_id uuid, invite_id uuid, household_id uuid, session_id uuid)
language sql stable security definer set search_path = '' as $$
  select g.id, g.invite_id, g.household_id, s.id
  from wedding.guest_sessions s
  join wedding.guests g on g.id = s.guest_id and not g.is_deleted
  join wedding.invites i on i.id = g.invite_id and not i.is_deleted
  where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and not s.is_deleted
    and s.expires_at > now();
$$;

-- Today in Singapore, where the reply-by date is meant.
create function wedding_public._today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Singapore')::date;
$$;

-- Opens a session for the guest with this code (spaces and capitals ignored) and returns its
-- token, or null for a code nobody has. Ten wrong codes from one client, or 200 from everyone,
-- in 15 minutes and every code is refused for a while.
create function wedding_public.open_session(p_code text, p_client_hash text)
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
  where lower(g.code) = lower(btrim(coalesce(p_code, ''))) and not g.is_deleted;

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

-- Everything the page shows the token's guest: themselves, their group, the group's songs, the
-- sections that aren't hidden, the story and the dates. Records the visit.
create function wedding_public.page(p_token text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
  v_dietary_live boolean;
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
          select jsonb_agg(jsonb_build_object('guestId', a.guest_id, 'name', a.name, 'rsvp', a.rsvp,
                                              'checkBackOn', a.check_back_on) order by a.position)
          from (
            select distinct on (r.guest_id) r.guest_id, og.name, og.position, r.rsvp, r.check_back_on
            from wedding.rsvp_answers r
            join wedding.guests og on og.id = r.guest_id and not og.is_deleted
            where r.answered_by = g.id and og.invite_id = g.invite_id and not r.is_deleted
              and (v_last_visit is null or r.answered_at <= v_last_visit)
            order by r.guest_id, r.answered_at desc
          ) a), '[]'::jsonb))
      from wedding.guests g where g.id = v_me.guest_id),
    'group', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', g.id,
          'name', g.name,
          'attendsChurch', g.attends_church,
          'attendsDinner', g.attends_dinner,
          'rsvp', g.rsvp,
          'checkBackOn', g.check_back_on,
          'answeredAt', g.answered_at,
          'answeredByName', (select b.name from wedding.guests b where b.id = g.answered_by))
        || case when v_dietary_live
             then jsonb_build_object('dietary', to_jsonb(g.dietary), 'dietaryOther', g.dietary_other)
             else '{}'::jsonb end
        order by g.position, g.created_at)
      from wedding.guests g where g.invite_id = v_me.invite_id and not g.is_deleted), '[]'::jsonb),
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
      where p.household_id = v_me.household_id and p.status <> 'hidden' and not p.is_deleted), '[]'::jsonb),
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

-- Answers yes, no or maybe for anyone in the token's group, until the reply-by date. The answer
-- lands on the guest and is added to the history, with who gave it.
create function wedding_public.save_rsvp(p_token text, p_guest_id uuid, p_rsvp text, p_check_back_on date)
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
  set rsvp = p_rsvp, check_back_on = v_check_back, answered_at = now(), answered_by = v_me.guest_id
  where id = v_target.id;

  insert into wedding.rsvp_answers
    (household_id, guest_id, answered_by, rsvp, check_back_on, dietary, dietary_other)
  values
    (v_me.household_id, v_target.id, v_me.guest_id, p_rsvp, v_check_back, v_target.dietary,
     v_target.dietary_other);
end;
$$;

-- Adds a song request: a link (https) or a title, with an artist if they know it.
create function wedding_public.add_song(p_token text, p_url text, p_title text, p_artist text)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_artist text := nullif(btrim(coalesce(p_artist, '')), '');
  v_id uuid;
begin
  select * into v_me from wedding_public._me(p_token);
  if v_me.guest_id is null then
    raise exception using errcode = 'P0001', message = 'signed-out';
  end if;
  if (v_url is null and v_title is null) or (v_url is not null and v_url !~ '^https://')
     or char_length(coalesce(v_url, '')) > 500 or char_length(coalesce(v_title, '')) > 120
     or char_length(coalesce(v_artist, '')) > 120 then
    raise exception using errcode = 'P0001', message = 'invalid-input';
  end if;

  insert into wedding.songs (household_id, guest_id, url, title, artist)
  values (v_me.household_id, v_me.guest_id, v_url, v_title, v_artist)
  returning id into v_id;
  return v_id;
end;
$$;

-- Takes back one of your own song requests (soft delete).
create function wedding_public.remove_song(p_token text, p_song_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
begin
  select * into v_me from wedding_public._me(p_token);
  if v_me.guest_id is null then
    raise exception using errcode = 'P0001', message = 'signed-out';
  end if;
  update wedding.songs set is_deleted = true, deleted_at = now()
  where id = p_song_id and guest_id = v_me.guest_id and not is_deleted;
  if not found then
    raise exception using errcode = 'P0001', message = 'not-yours';
  end if;
end;
$$;

-- "Not you? Leave": closes this session.
create function wedding_public.close_session(p_token text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me record;
begin
  select * into v_me from wedding_public._me(p_token);
  if v_me.session_id is not null then
    update wedding.guest_sessions set is_deleted = true, deleted_at = now() where id = v_me.session_id;
  end if;
end;
$$;

revoke all on all functions in schema wedding_public from public, anon, authenticated;
grant execute on function
  wedding_public.open_session(text, text),
  wedding_public.page(text),
  wedding_public.save_rsvp(text, uuid, text, date),
  wedding_public.add_song(text, text, text, text),
  wedding_public.remove_song(text, uuid),
  wedding_public.close_session(text)
to anon;
