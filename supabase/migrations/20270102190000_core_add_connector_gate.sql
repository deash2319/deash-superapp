-- Claude connects as one of us (Deon, 2 Jan 2027). Its token is a full sign-in for that person, and
-- OAuth scopes do not limit what the database gives it. So a token made for a connector, which is
-- the only kind with a `client_id`, may reach `pins` and nothing else.
-- DECISION: connectors are limited by the database, not by our own code — ADR-0035
--
-- PostgREST runs this before EVERY request of every app. It reads settings only, no tables. To
-- turn it off: alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';

-- A schema of its own, so that `anon` can be let in here without being let into `core`.
create schema gate;
grant usage on schema gate to anon, authenticated, service_role;

create function gate.limit_connectors() returns void
  language plpgsql stable set search_path = '' as $$
declare
  claims jsonb := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
  headers jsonb;
  asked text;
begin
  if claims ->> 'client_id' is null then
    return;
  end if;
  headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  -- The header that names the schema depends on the method; none means the first one, `public`.
  asked := case
    when current_setting('request.method', true) in ('GET', 'HEAD') then headers ->> 'accept-profile'
    else headers ->> 'content-profile'
  end;
  if asked is distinct from 'pins' then
    raise insufficient_privilege using message = 'Connectors can only use Places';
  end if;
end;
$$;

comment on function gate.limit_connectors() is
  'Runs before every Data API request: a connector''s token reaches schema pins only (ADR-0035).';

alter role authenticator set pgrst.db_pre_request = 'gate.limit_connectors';
notify pgrst, 'reload config';

-- Storage does not go through that check, so its own policy says the same. Restrictive: it is
-- asked on top of each bucket's rules, and changes nothing for our own sign-ins.
create policy connectors_reach_pins_only on storage.objects as restrictive for all to authenticated
  using (((select auth.jwt()) ->> 'client_id') is null or bucket_id = 'pins-media')
  with check (((select auth.jwt()) ->> 'client_id') is null or bucket_id = 'pins-media');
