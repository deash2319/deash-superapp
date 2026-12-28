-- Household id in the access token (ADR-0015).
-- Supabase Auth calls this before it issues a token. It adds `household_id` (the person's
-- earliest live membership, the same rule as the apps' household lookups) so the server knows
-- the household without a query. RLS stays the source of truth; the claim only saves a lookup.
create function core.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  household uuid;
begin
  select household_id into household
  from core.household_members
  where user_id = (event ->> 'user_id')::uuid
    and not is_deleted
  order by created_at
  limit 1;

  if household is not null then
    claims := jsonb_set(claims, '{household_id}', to_jsonb(household::text));
  end if;

  return event || jsonb_build_object('claims', claims);
end;
$$;

comment on function core.custom_access_token_hook(jsonb) is
  'Custom Access Token hook: adds household_id to the access token so getViewer() needs no membership query (ADR-0015). Only Supabase Auth may call it.';

grant usage on schema core to supabase_auth_admin;
grant execute on function core.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function core.custom_access_token_hook(jsonb) from authenticated, anon, public;
