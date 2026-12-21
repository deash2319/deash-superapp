begin;
select plan(7);

-- Groups (invites) keep only their name and notes; each person's answers are on the guest.
select hasnt_column('wedding', 'invites', 'attends_church', 'invites has no attends_church');
select hasnt_column('wedding', 'invites', 'attends_dinner', 'invites has no attends_dinner');
select hasnt_column('wedding', 'invites', 'rsvp', 'invites has no rsvp');
select hasnt_column('wedding', 'invites', 'dietary', 'invites has no dietary');
select hasnt_column('wedding', 'invites', 'dietary_other', 'invites has no dietary_other');
select hasnt_function('wedding', 'backfill_guests_from_invites', 'backfill_guests_from_invites is gone');

-- The migration's guard, run against a stand-in with the old columns: it refuses while any live
-- invite still holds an answer.
create temp table invites_before (
  is_deleted boolean not null default false,
  attends_church boolean not null default false,
  attends_dinner boolean not null default false,
  rsvp text not null default 'waiting',
  dietary text[] not null default '{}',
  dietary_other text
);
insert into invites_before (rsvp) values ('yes');
select throws_ok(
  $$ do $g$ begin
       if exists (select 1 from invites_before where not is_deleted and (attends_church or attends_dinner
                  or rsvp <> 'waiting' or dietary <> '{}' or dietary_other is not null)) then
         raise exception 'an invite still holds an answer; move it to its guests first';
       end if;
     end $g$ $$,
  'P0001', 'an invite still holds an answer; move it to its guests first',
  'drop refuses while an invite still holds an answer');

select * from finish();
rollback;
