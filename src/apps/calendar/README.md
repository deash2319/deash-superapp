# deashcal (`calendar`)

Purpose: our shared calendar.
Status: to port. Folders only so far: no data model or database schema yet.

## Current state (playbook step 1)

Old repo / Supabase project: _to add_ · row counts: _to add_ · screenshots: _to add_

Keep: … · Change: … · Drop: …

User feedback: Deon — … · Ash — …
(What do you open it for? What is annoying? What do you never use? What is missing?)

## Top tasks (step 2)

1. … (≤ 2 taps from opening the icon)

Flows · Wireframes: _to add_

Look and feel: placeholders until step 2. The rose accent and cream background are borrowed from the hub; the pink tile colour and calendar icon are new.

## Domain and data (step 3)

Entities and rules · Tables and key columns (with `source` / `source_ref` and soft-delete columns) · Old → new column mapping

The schema is `calendar`. Its first migration and RLS tests are written at step 4. `pnpm new-app` will not run again for an existing app, so add by hand: the migration and pgTAP test (start from `templates/app/`), and `calendar` in the `schemas` list of `supabase/config.jsonc`.

## Integrations

Telegram backfill (events) in Phase 2; MCP tools in Phase 3.

## Done when

Definition of Done (standards §10), and the hub's next-event card reads real events (#11).
