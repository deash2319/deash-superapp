-- Timed exercises (feedback of 17 Dec, planks): an exercise is measured in weight and reps, or in
-- time held. A timed set keeps its seconds in duration_seconds, with reps and weight at 0.
-- Additive only: both columns have defaults that keep every existing row as it was.
-- Amendment to ADR-0005.

alter table fitness.exercises
  add column measure text not null default 'reps'
    constraint exercises_measure_check check (measure in ('reps', 'time'));

alter table fitness.lift_sets
  add column duration_seconds integer
    constraint lift_sets_duration_check check (duration_seconds between 1 and 3600);

-- The library's plank is a hold. Only library rows are changed, matched by key, never by name.
update fitness.exercises
set measure = 'time', updated_at = now()
where library_key in ('plank', 'side_plank', 'wall_sit', 'dead_hang') and measure = 'reps';
