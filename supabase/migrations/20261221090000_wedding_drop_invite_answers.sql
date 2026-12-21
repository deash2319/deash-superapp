-- The "drop later" step of moving answers from groups to people (ADR-0011 amendment, plan of
-- 21 Dec): church, dinner, RSVP and dietary needs live on each guest, and no code reads the
-- invite's copies any more.
-- DECISION: refuse to run while any live invite still holds an answer, so nothing is lost
-- DECISION: dropping is safe only after the guest page shipped (20 Dec); the app reads
--           invites as `id, name, notes`

do $$
begin
  if exists (select 1 from wedding.invites where not is_deleted and (attends_church or attends_dinner
             or rsvp <> 'waiting' or dietary <> '{}' or dietary_other is not null)) then
    raise exception 'an invite still holds an answer; move it to its guests first';
  end if;
end;
$$;

drop function wedding.backfill_guests_from_invites();

alter table wedding.invites
  drop column attends_church,
  drop column attends_dinner,
  drop column rsvp,
  drop column dietary,
  drop column dietary_other;
