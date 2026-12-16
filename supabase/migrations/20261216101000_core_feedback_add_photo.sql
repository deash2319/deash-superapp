-- Feedback screenshots: a note can carry one photo, usually a screenshot of the bug, picked from
-- the phone's photos and shrunk on the phone first. The file lives in the private
-- `feedback-photos` bucket under `<household_id>/<photo_path>`; the column keeps the part after
-- the household, so a note never names another household's folder.

alter table core.feedback add column photo_path text
  check (photo_path is null or (photo_path ~ '^[a-z0-9-]+\.jpg$' and char_length(photo_path) <= 100));

-- Private bucket. The first folder of each path is the household, which decides access.
-- No delete or update policy: a note's photo is written once, and a deleted note keeps its file
-- until a retention job exists (01-architecture, Storage).
insert into storage.buckets (id, name, public) values ('feedback-photos', 'feedback-photos', false);

create policy feedback_photos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'feedback-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
create policy feedback_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'feedback-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
  );
