-- Basketball is a cardio activity of its own (Deon, 31 Dec), and the share of a session spent
-- moving is no longer only for a dance: basketball and other stop-start sport keep one too.
-- Additive only: no row changes, and every row allowed before still is. Amendment to ADR-0005.

alter table fitness.cardio_entries
  drop constraint cardio_entries_activity_check,
  add constraint cardio_entries_activity_check check (
    activity in (
      'run', 'walk', 'cycle', 'row', 'swim', 'dance', 'basketball', 'elliptical', 'hiit', 'other'
    )
  ),
  drop constraint cardio_entries_dance_only_check,
  add constraint cardio_entries_dance_only_check check (activity = 'dance' or dance_style is null),
  add constraint cardio_entries_share_check check (
    activity in ('dance', 'basketball', 'other') or active_percent is null
  );
