-- Light or dark per person, per app (ADR-0012). 'system' follows the phone's setting.
-- Lives on core.user_app_prefs, which is already one row per person per app with
-- own-row writes (RLS) and soft delete, so no new table or policy is needed.
alter table core.user_app_prefs
  add column theme text not null default 'system'
    check (theme in ('system', 'light', 'dark'));

comment on column core.user_app_prefs.theme is
  'Light or dark for this person in this app: system (follow the phone), light or dark.';
