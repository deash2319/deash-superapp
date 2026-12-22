-- Wedding dinner plan: sorting everyone already invited to the church down to a dinner list that
-- fits the venue. A person is in for dinner (attends_dinner), a maybe we haven't decided on
-- (dinner_undecided), or church only (neither). The limit is the venue's pax.
-- DECISION: "maybe" is its own flag rather than a third value of attends_dinner, so the guest page,
--           seating and counts keep reading attends_dinner unchanged — ADR-0019
-- DECISION: additive only; no data changes (every existing guest stays as they are)

alter table wedding.guests
  add column dinner_undecided boolean not null default false,
  add constraint guests_dinner_undecided_not_in
    check (not (dinner_undecided and attends_dinner));

comment on column wedding.guests.dinner_undecided is
  'On the dinner shortlist but not yet invited to dinner. Never true while attends_dinner is.';

alter table wedding.settings
  add column dinner_pax_limit integer check (dinner_pax_limit between 1 and 2000);

comment on column wedding.settings.dinner_pax_limit is
  'How many people the dinner venue takes; null until set.';
