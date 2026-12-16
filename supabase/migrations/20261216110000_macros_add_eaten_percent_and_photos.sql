-- Macros, photo first: the AI now estimates the portion the photo shows, so the old Small /
-- Regular / Large pick gives way to how much of it was eaten, and meal photos are kept as small
-- thumbnails for the photo gallery.

-- How much of the photographed or described food was eaten, in steps of 5%. Null for foods typed
-- by hand, and for entries from before this change (they keep their old `portion`).
alter table macros.food_entries add column eaten_percent smallint
  check (eaten_percent between 5 and 100 and eaten_percent % 5 = 0);

-- DECISION: `portion` stays for the rows that have it and is no longer written; a later
-- migration drops it once nothing reads it (01-architecture: additive first).
comment on column macros.food_entries.portion is
  'Old Small/Regular/Large pick, kept for rows before eaten_percent. No longer written.';

-- The meal's thumbnail in the `macros-photos` bucket, as `<yyyy>/<file>.jpg` inside the
-- household's folder. Several entries may share one photo (a meal logged again from the gallery).
alter table macros.food_entries add column photo_path text
  check (photo_path is null or photo_path ~ '^[0-9]{4}/[a-z0-9-]+\.jpg$');

-- The gallery lists a person's photos newest first.
create index food_entries_photos_idx
  on macros.food_entries (person_id, eaten_at desc)
  where photo_path is not null and not is_deleted;

-- Private bucket, as 01-architecture names it. The first folder of each path is the household,
-- which decides access. No update or delete policy: a photo is written once.
insert into storage.buckets (id, name, public) values ('macros-photos', 'macros-photos', false);

create policy macros_photos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'macros-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
create policy macros_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'macros-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
