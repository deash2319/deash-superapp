-- Exercises get a muscle group (Chest was missing: lifts only had push, pull, legs or core) and
-- the equipment used, so "Bench press" with a barbell and with dumbbells are two exercises with
-- their own history, and the exercise list can be filtered by either.

alter table fitness.exercises
  add column muscle_group text check (muscle_group in
    ('chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'glutes', 'core', 'full_body')),
  add column equipment text not null default 'other' check (equipment in
    ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'other'));

-- Library exercises: what each one works and what it is done with.
update fitness.exercises e set muscle_group = m.muscle_group, equipment = m.equipment
from (values
  ('bench_press', 'chest', 'barbell'),
  ('incline_db_press', 'chest', 'dumbbell'),
  ('overhead_press', 'shoulders', 'barbell'),
  ('push_up', 'chest', 'bodyweight'),
  ('dip', 'triceps', 'bodyweight'),
  ('lateral_raise', 'shoulders', 'dumbbell'),
  ('triceps_pushdown', 'triceps', 'cable'),
  ('pull_up', 'back', 'bodyweight'),
  ('lat_pulldown', 'back', 'cable'),
  ('barbell_row', 'back', 'barbell'),
  ('cable_row', 'back', 'cable'),
  ('face_pull', 'shoulders', 'cable'),
  ('biceps_curl', 'biceps', 'dumbbell'),
  ('squat', 'legs', 'barbell'),
  ('goblet_squat', 'legs', 'kettlebell'),
  ('leg_press', 'legs', 'machine'),
  ('romanian_deadlift', 'legs', 'barbell'),
  ('deadlift', 'full_body', 'barbell'),
  ('lunge', 'legs', 'dumbbell'),
  ('hip_thrust', 'glutes', 'barbell'),
  ('leg_curl', 'legs', 'machine'),
  ('calf_raise', 'legs', 'machine'),
  ('plank', 'core', 'bodyweight'),
  ('dead_bug', 'core', 'bodyweight')
) as m (library_key, muscle_group, equipment)
where e.library_key = m.library_key;

-- Exercises added by hand: the nearest group to their type; they can be changed in the app.
update fitness.exercises set muscle_group = case category
    when 'push' then 'chest' when 'pull' then 'back' when 'legs' then 'legs' else 'core' end
  where muscle_group is null;

-- DECISION: left nullable, so an import or an older writer that does not know the column still
-- works; the app reads a missing group as the nearest one to the type (fitness.mappers.ts).

-- The same name may now be used once per kind of equipment.
drop index fitness.exercises_live_name_key;
create unique index exercises_live_name_key
  on fitness.exercises (household_id, lower(name), equipment) where not is_deleted;
