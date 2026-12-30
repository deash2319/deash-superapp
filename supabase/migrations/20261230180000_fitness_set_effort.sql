-- How hard a set was, when the person says (Deon, 30 Dec): optional, so most rows keep null.
-- For bodyweight exercises and holds, weight_kg is the weight added to the body. Additive only.
-- Amendment to ADR-0005.

alter table fitness.lift_sets
  add column effort text
    constraint lift_sets_effort_check check (effort in ('easy', 'moderate', 'hard'));
