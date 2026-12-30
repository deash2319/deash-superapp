-- How each person sees Calendar: its layout on a laptop, and whether free evenings are marked.
-- Lives on core.user_app_prefs, which is already one row per person per app with own-row writes
-- (RLS) and soft delete, so no new table or policy is needed. Additive: the app that is live
-- before the next deploy does not read these columns.
alter table core.user_app_prefs
  add column laptop_layout text not null default 'wide'
    check (laptop_layout in ('wide', 'phone')),
  add column shows_free_evenings boolean not null default false;

comment on column core.user_app_prefs.laptop_layout is
  'From 1024 px, for this person in this app: wide (the laptop views) or phone (the phone''s view, centred).';
comment on column core.user_app_prefs.shows_free_evenings is
  'Calendar: whether evenings with nothing planned are marked for this person.';
