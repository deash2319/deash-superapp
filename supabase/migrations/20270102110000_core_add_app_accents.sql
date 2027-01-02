-- The colours a person picked for the parts of an app, such as Money's Mine, Record, Scan and Cards.
-- Lives on core.user_app_prefs, which is already one row per person per app with own-row writes
-- (RLS) and soft delete, so no new table or policy is needed. Which parts and colours there are is
-- the app's own business; it ignores what it does not know. Additive: the app that is live before
-- the next deploy does not read this column.
alter table core.user_app_prefs
  add column accents jsonb not null default '{}'::jsonb
    check (jsonb_typeof(accents) = 'object' and pg_column_size(accents) <= 1000);

comment on column core.user_app_prefs.accents is
  'This person''s colour for each part of the app, such as {"mine": "green"}. A part left out keeps the app''s own colours.';
