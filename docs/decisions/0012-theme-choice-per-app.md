# ADR-0012: Light or dark, chosen per person per app
Date: 2026-12-14 · Status: accepted (Deon, 2026-12-14)

Context: every app has light and dark colours, but until now they followed the phone's setting only. Deon wants each of us to pick light or dark per app (starting with Aligner Tracker), each app keeping its own colours for both. The apps are prerendered (Cache Components), so the server can't read the choice while building the page without making every app dynamic, and a choice applied after the page shows would flash the wrong colours.

Options for where the choice is saved:
- A) A new `core.theme_choices` table. Another table, policies and tests for one value.
- B) A `theme` column on `core.user_app_prefs`, which is already one row per person per app with own-row writes (RLS) and soft delete.
- C) Only on the phone (localStorage). No sync between a person's phone and laptop.

Options for applying it:
- A) Read it on the server in each app's layout. Makes every app page dynamic.
- B) Keep a copy on the phone, apply it with a tiny script in the root layout's `<head>` before the first paint, and sync with the server after.

Options for the colour files:
- A) Keep `@media (prefers-color-scheme: dark)` blocks and repeat the dark values under `[data-theme='dark']`. Every dark value written twice.
- B) One `light-dark(light, dark)` pair per token, resolved by `color-scheme`.

Decision: save B, apply B, files B.
- `core.user_app_prefs.theme` is `system` (follow the phone, the default), `light` or `dark`. The Hub uses the slug `shell`.
- `<html data-theme>` holds the choice for the app being shown; no attribute means follow the phone. `:root` sets `color-scheme: light dark`, and `[data-theme]` narrows it to one.
- The boot script (`themeBootScript`, root layout) reads `localStorage['theme:<slug>']` for the app in the address. `AppTheme` re-applies it when moving between apps, then loads the saved choice and, if it differs (picked on another device), takes it.
- Each `<slug>.theme.css` writes every colour as a `light-dark()` pair. Lightning CSS (in the Tailwind build) turns these into variables that also work on older browsers.
- `ThemeEntry` (Light, Dark, Match phone) sits in each app's Settings.

Consequences: no flash when opening an app on a phone that has picked before. On a new device the first visit follows the phone until the saved choice loads (well under a second), then sticks. Apps not yet moved to `light-dark()` keep following the phone until they are; they get the toggle when they move. To undo: drop the column (migration), remove the script, `ThemeEntry` and the `data-theme` rules.

Amendment (Deon, 2026-12-15): the toggle moves to a sun and moon pill at the top right of every app and Our Hub (sun on the left for light, moon on the right for dark; one tap switches). `AppTheme` puts it in the corner and screens add `--theme-pill-room` to their top padding so their own header buttons sit below it; an app can place it in its own header instead with `<AppTheme pill="inline">` and `<AppThemePill />`. Each app follows the phone until the first tap; `ThemeEntry` in Settings becomes one "Follow my phone" switch that goes back to that. Each app sets `--theme-pill-track` (darker than the page in light, lighter in dark), and may set `--theme-pill-knob` and `--theme-pill-ring`; `globals.css` has fallbacks.

Amendment (Deon, 2026-12-22): the Appearance card ("Follow my phone") comes out of every app's Settings and the hub's, as the pill already switches light and dark. Each app follows the phone until the first tap on the pill, then keeps what was last picked; there is no way back to following the phone from the app.

Amendment (Deon, 2026-12-29): in Glass, the hub and every app share the hub's light or dark choice, and the pill in any of them changes it for all. Classic keeps one choice per app (ADR-0026).

Amendment (2 January 2027, with Money's design): a person can also pick the colours of an app that offers it. They are saved in `accents` (jsonb: part → colour) on the same row, and read on the server with the light or dark choice (`getHubContext().accents`); each app checks them against its own list. Money is the first. They are drawn from the server on, so unlike light and dark they need no copy on the phone.
