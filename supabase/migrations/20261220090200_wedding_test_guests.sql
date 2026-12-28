-- Test guests for trying the guest page on the live site (plan of 20 Dec): a family on the Formal
-- template (church and dinner), close friends on Casual (church and dinner), and a regular friend
-- at church only. Every row is marked source = 'test', so turning them off is one call.
-- Run by hand in the SQL editor; no one else can run these:
--   select wedding.seed_test_guests();       -- adds them (again, after turning them off)
--   select wedding.turn_off_test_guests();   -- soft-deletes every test row
-- The same data runs in sample mode: src/apps/wedding/infrastructure/wedding-test-guests.mocks.ts.
-- DECISION: deletes are soft — ADR-0003

-- Story moments can be imported or seeded, so they get the import key like other tables.
create unique index story_moments_source_key
  on wedding.story_moments (household_id, source, source_ref) where not is_deleted;

create function wedding.seed_test_guests(p_household_id uuid default null)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_household uuid := coalesce(
    p_household_id,
    (select id from core.households where not is_deleted order by created_at limit 1));
  v_formal uuid;
  v_casual uuid;
  v_guest record;
  v_id uuid;
  v_category uuid;
begin
  if v_household is null then
    raise exception 'no household to add test guests to';
  end if;

  insert into wedding.templates (household_id, name, body, source, source_ref) values
    (v_household, 'Formal (test)',
     E'Dear {{name}},\n\n{{personal}}\n\nWe would be honoured to have you with us. Please reply at {{link}} with your code {{code}} by {{reply_by}}.\n\nWith love,\nDeon & Ash',
     'test', 'template-formal'),
    (v_household, 'Casual (test)',
     'Hey {{name}}! {{personal}} We''re getting married 🎉 Tell us if you can make it: {{link}} (code: {{code}}). Reply by {{reply_by}} 🙏',
     'test', 'template-casual')
  on conflict (household_id, source, source_ref) where not is_deleted do nothing;
  select id into v_formal from wedding.templates
    where household_id = v_household and source = 'test' and source_ref = 'template-formal' and not is_deleted;
  select id into v_casual from wedding.templates
    where household_id = v_household and source = 'test' and source_ref = 'template-casual' and not is_deleted;

  insert into wedding.categories (household_id, name, kind, template_id, position, source, source_ref) values
    (v_household, 'Family (test)', 'circle', v_formal, 900, 'test', 'category-family'),
    (v_household, 'SAICO (test)', 'circle', v_casual, 901, 'test', 'category-saico'),
    (v_household, 'Best man (test)', 'role', v_formal, 902, 'test', 'category-best-man'),
    (v_household, 'Uni (test)', 'circle', v_casual, 903, 'test', 'category-uni')
  on conflict (household_id, source, source_ref) where not is_deleted do nothing;

  insert into wedding.invites (household_id, name, source, source_ref) values
    (v_household, 'Test family', 'test', 'group-family'),
    (v_household, 'Test close friends', 'test', 'group-close'),
    (v_household, 'Test regular friend', 'test', 'group-friend')
  on conflict (household_id, source, source_ref) where not is_deleted do nothing;

  for v_guest in
    select * from (values
      ('group-family', 'TestFamily1', 'Uncle Ben Test', 0, 'both', true, true, 'formal', array['category-family'],
       'Thank you for watching over us since we were small. (test personal line)',
       'Hi Uncle Ben! (test greeting)', 'You taught Deon to ride a bike. (test how-we-know)'),
      ('group-family', 'TestFamily2', 'Auntie May Test', 1, 'both', true, true, 'formal', array['category-family'],
       'Your cooking got us through every exam. (test personal line)',
       'Hi Auntie May! (test greeting)', 'The best Sunday lunches in Singapore. (test how-we-know)'),
      ('group-family', 'TestFamily3', 'Leo Test', 2, 'both', true, true, 'formal', array['category-family'],
       'Ring bearer, if you want the job! (test personal line)',
       'Hey Leo! (test greeting)', 'Our favourite little cousin. (test how-we-know)'),
      ('group-close', 'TestClose1', 'Sam Test', 0, 'deon', true, true, 'casual',
       array['category-saico', 'category-best-man'],
       'Best man duties start now. (test personal line)',
       'Sam!! (test greeting)', 'Ten years of SAICO rehearsals. (test how-we-know)'),
      ('group-close', 'TestClose2', 'Jo Test', 1, 'deon', true, true, 'casual', array[]::text[],
       'So glad Sam found you. (test personal line)',
       'Hi Jo! (test greeting)', 'Sam’s better half. (test how-we-know)'),
      ('group-friend', 'TestFriend1', 'Kit Test', 0, 'ash', true, false, 'casual', array['category-uni'],
       'Come celebrate with us at church! (test personal line)',
       'Hi Kit! (test greeting)', 'Ash’s uni project partner. (test how-we-know)')
    ) as t (grp, code, name, position, side, church, dinner, template, categories, personal, greeting, how_we_know)
  loop
    insert into wedding.guests
      (household_id, invite_id, name, position, side, attends_church, attends_dinner, code, template_id,
       source, source_ref)
    select v_household, i.id, v_guest.name, v_guest.position, v_guest.side, v_guest.church, v_guest.dinner,
           v_guest.code, case v_guest.template when 'formal' then v_formal else v_casual end,
           'test', lower(v_guest.code)
    from wedding.invites i
    where i.household_id = v_household and i.source = 'test' and i.source_ref = v_guest.grp and not i.is_deleted
    on conflict (household_id, source, source_ref) where not is_deleted do nothing;

    select id into v_id from wedding.guests
      where household_id = v_household and source = 'test' and source_ref = lower(v_guest.code)
        and not is_deleted;

    insert into wedding.guest_placeholders (household_id, guest_id, key, value, source, source_ref) values
      (v_household, v_id, 'personal', v_guest.personal, 'test', lower(v_guest.code) || '-personal'),
      (v_household, v_id, 'greeting', v_guest.greeting, 'test', lower(v_guest.code) || '-greeting'),
      (v_household, v_id, 'how_we_know', v_guest.how_we_know, 'test', lower(v_guest.code) || '-how_we_know')
    on conflict (guest_id, key) where not is_deleted do nothing;

    foreach v_category in array (
      select coalesce(array_agg(c.id), '{}') from wedding.categories c
      where c.household_id = v_household and c.source = 'test' and c.source_ref = any (v_guest.categories)
        and not c.is_deleted)
    loop
      insert into wedding.guest_categories (household_id, guest_id, category_id, source, source_ref)
      values (v_household, v_id, v_category, 'test', lower(v_guest.code) || '-' || v_category)
      on conflict (guest_id, category_id) where not is_deleted do nothing;
    end loop;
  end loop;

  -- The page's parts: live, coming soon or hidden. Real sections, when written, take the key.
  insert into wedding.page_sections (household_id, key, status, live_from, source, source_ref)
  select v_household, s.key, s.status, case when s.status = 'live' then now() end, 'test', 'section-' || s.key
  from (values ('greeting', 'live'), ('countdown', 'live'), ('how_we_know', 'live'), ('story', 'live'),
               ('rsvp', 'live'), ('songs', 'live'), ('dietary', 'coming_soon'),
               ('location', 'coming_soon'), ('wishes', 'hidden')) as s (key, status)
  where not exists (select 1 from wedding.page_sections p
                    where p.household_id = v_household and p.key = s.key and not p.is_deleted);

  insert into wedding.story_moments (household_id, position, title, happened_on, body, source, source_ref) values
    (v_household, 0, 'How we met (test)', '2019-03-01', 'A placeholder for the story of how we met.',
     'test', 'story-met'),
    (v_household, 1, 'The proposal (test)', '2026-06-01', 'A placeholder for the proposal story.',
     'test', 'story-proposal')
  on conflict (household_id, source, source_ref) where not is_deleted do nothing;

  -- The reply-by date, only when none is set yet.
  update wedding.settings set reply_by = '2027-03-31'
  where household_id = v_household and not is_deleted and reply_by is null;
end;
$$;

-- Soft-deletes every test row (ADR-0003); run seed_test_guests() again to bring fresh ones back.
create function wedding.turn_off_test_guests()
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  t text;
begin
  foreach t in array array['guest_categories', 'guest_placeholders', 'guests', 'invites', 'categories',
                           'templates', 'page_sections', 'story_moments'] loop
    execute format(
      'update wedding.%I set is_deleted = true, deleted_at = now() where source = ''test'' and not is_deleted', t);
  end loop;
  -- Their answers, sessions and songs go with them.
  update wedding.songs s set is_deleted = true, deleted_at = now()
  from wedding.guests g where g.id = s.guest_id and g.source = 'test' and not s.is_deleted;
  update wedding.guest_sessions s set is_deleted = true, deleted_at = now()
  from wedding.guests g where g.id = s.guest_id and g.source = 'test' and not s.is_deleted;
end;
$$;

revoke all on function wedding.seed_test_guests(uuid), wedding.turn_off_test_guests()
  from public, anon, authenticated;
