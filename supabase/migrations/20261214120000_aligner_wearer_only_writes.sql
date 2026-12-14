-- Aligner Tracker: only a treatment's own wearer can change it, its breaks or its photos.
-- The other household member can still see all of it (view only), as before. Until now any
-- member could also change or soft delete another wearer's rows; this closes that.

-- True when the signed-in person wears the treatment. Security definer so the policies below
-- can ask without depending on the treatments table's own policies.
create function aligner.is_wearer_of(target_treatment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from aligner.treatments
    where id = target_treatment
      and wearer_id = (select auth.uid())
  );
$$;

revoke execute on function aligner.is_wearer_of(uuid) from public, anon;
grant execute on function aligner.is_wearer_of(uuid) to authenticated, service_role;

-- Treatments: you can only start or change your own.
drop policy members_insert on aligner.treatments;
create policy wearer_insert on aligner.treatments for insert to authenticated
  with check (
    core.is_household_member(household_id)
    and created_by = (select auth.uid())
    and wearer_id = (select auth.uid())
  );

drop policy members_update on aligner.treatments;
create policy wearer_update on aligner.treatments for update to authenticated
  using (core.is_household_member(household_id) and wearer_id = (select auth.uid()))
  with check (core.is_household_member(household_id) and wearer_id = (select auth.uid()));

-- Breaks and photo check-ins: only on a treatment you wear. A soft delete is an update, so it
-- is covered too.
do $$
declare
  t text;
begin
  foreach t in array array['out_breaks', 'photo_checkins'] loop
    execute format('drop policy members_insert on aligner.%I', t);
    execute format('drop policy members_update on aligner.%I', t);
    execute format(
      'create policy wearer_insert on aligner.%I for insert to authenticated
         with check (
           core.is_household_member(household_id)
           and created_by = (select auth.uid())
           and aligner.is_wearer_of(treatment_id)
         )', t);
    execute format(
      'create policy wearer_update on aligner.%I for update to authenticated
         using (core.is_household_member(household_id) and aligner.is_wearer_of(treatment_id))
         with check (core.is_household_member(household_id) and aligner.is_wearer_of(treatment_id))',
      t);
  end loop;
end;
$$;

-- Photo files: paths are <household>/<treatment>/<check-in>/<file>, so uploads go only into a
-- treatment you wear. Reading stays open to the household, so the other member sees the photos.
drop policy aligner_photos_insert on storage.objects;
create policy aligner_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'aligner-photos'
    and exists (
      select 1 from core.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
        and not m.is_deleted
    )
    and exists (
      select 1 from aligner.treatments t
      where t.id::text = (storage.foldername(name))[2]
        and t.household_id::text = (storage.foldername(name))[1]
        and t.wearer_id = (select auth.uid())
    )
  );
