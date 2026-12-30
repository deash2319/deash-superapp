-- Cardio says how it went (Deon, 30 Dec): dancing is its own activity, every session has an
-- intensity, and a dance keeps what kind it was and how much of the time was spent dancing.
-- Additive only: rows from before keep nulls. Amendment to ADR-0005.

alter table fitness.cardio_entries
  drop constraint cardio_entries_activity_check,
  add constraint cardio_entries_activity_check check (
    activity in ('run', 'walk', 'cycle', 'row', 'swim', 'dance', 'elliptical', 'hiit', 'other')
  ),
  add column intensity text
    constraint cardio_entries_intensity_check check (intensity in ('easy', 'moderate', 'hard')),
  add column dance_style text
    constraint cardio_entries_dance_style_check
      check (dance_style in ('cypher', 'class', 'choreography', 'other')),
  add column active_percent integer
    constraint cardio_entries_active_percent_check check (active_percent between 10 and 100),
  add constraint cardio_entries_dance_only_check check (
    activity = 'dance' or (dance_style is null and active_percent is null)
  );
