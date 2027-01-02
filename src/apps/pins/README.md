# Places

Slug `pins`. Design and build plan: `claude/plans/2027-01-02-places-design.md` and `…-places-build.md` in the claude.ai Project.

## Purpose
Where we want to eat and go, and what we thought of it. One of us sends Claude a reel; the place waits in New with a few stills; once approved it can be browsed, planned, rated and looked back on.

## Top tasks
1. Check what Claude saved and approve it: open New, Approve (1 tap).

## Screens
| Route | Screen |
| --- | --- |
| `/pins/new` | New: everything waiting. Approve on each row, Approve all, or tap a row for its photos and every field. What was typed is saved before it is approved |
| `/pins/settings` | light or dark, Feedback, rejected places with Restore, where addresses come from |

The look is the film strip (design 1, 2 Jan 2027): near black and warm white, or white and near black; Fraunces for names, DM Sans for the rest; thin lines and square corners. Orange (`--pins-unsure`) marks what Claude guessed. The bar at the bottom is words without icons, as in the design. The sun and moon pill is in Settings, because the corner belongs to the photo.

## Data model
Schema `pins`.

| Table | Holds | Who writes |
| --- | --- | --- |
| `places` | what a place is, where, its price, hours and notes; `waiting`, `approved` or `rejected` | both of us |
| `links` | the posts it came from; one reel can give several places | both |
| `stills` | photos from the reel, or ours; `places.cover_still_id` is the cover | both |
| `plans` | a date or visit in Calendar, by the event's id | both |
| `visits`, `visit_photos` | each time we went | both |
| `ratings`, `wants` | half stars for a visit; "want to go" | their owner; both read |
| `person_settings` | country and reminders | their owner alone (ADR-0008) |
| `reminders_sent` | what was sent already | their owner, and the scheduled job |

Photos are in the private bucket `pins-media`.

## Rules worth knowing
- **Areas are worked out, never typed, in Singapore.** `domain/pins-area.entity.ts` has 34 names with a centre each; a place belongs to the nearest. Less than 1.25 times nearer than the next is marked unsure. Changing the list re-sorts places when they are next saved.
- **Price tabs are in SGD:** under 20, 20 to 40 with both ends, over 40, from the middle of the range. Abroad it is converted once, when saved.
- **Hours** never say closed without knowing. An empty day is closed; a missing one is unknown.
- **The same place** is the same Google id, or the same name within 150 m. Outlets of a chain are places of their own. Sending a rejected place again puts it back in New.
- **Nobody writes over the other unseen:** a place has a `version`, and a change from an older one is refused (`changed-meanwhile`).
- `unsure` lists what Claude guessed or the app could not settle.

## What Claude can do
`server/pins.tools.ts`, through the connector (ADR-0035). None approves, rejects or deletes.

| Tool | Does |
| --- | --- |
| `find_place` | finds a saved place by name or by the post's link, whatever its status |
| `save_place` | saves one place to wait in New, and opens five addresses to send stills to |
| `add_still` | keeps a still that was sent there, or one given as base64 |
| `update_place` | corrects the fields it is given |

The skill that uses them is `docs/skills/save-place/SKILL.md`, the master copy; each of us saves it to our own Claude. Change it here first.

Stills can come in two ways because neither could be tried before the connector was live: sent to a signed address (needs Supabase's address among Claude's allowed domains), or as text in the call (at most 64 KB, so a 45 KB photo). If both fail, a photo is added in the app.

## Our Hub Ask
| Read | Holds |
| --- | --- |
| `pins.places` | approved places: what, why, where, price, cuisine, hours, good for, warnings. Shared, so both of us get the same |

## Integrations
- `src/integrations/places`: OneMap for Singapore addresses when `ONEMAP_EMAIL` and `ONEMAP_PASSWORD` are set, OpenStreetMap's Nominatim otherwise and abroad (ADR-0034).
- `src/integrations/exchange-rates`: prices from abroad.

## Decisions
ADR-0034 (proposed), where places and map data come from.
