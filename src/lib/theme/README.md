# Theme

Light, dark or match the phone, chosen by each person for each app with the sun and moon pill
at the top right. Decision: ADR-0012 (and its 2026-12-15 amendment).

## Adding it to an app
1. Write every colour in `src/apps/<slug>/<slug>.theme.css` as a `light-dark(light, dark)` pair
   under `[data-app='<slug>']`, with no `@media (prefers-color-scheme)` block.
2. Set `--theme-pill-track` there too: darker than the page in light, lighter in dark. The knob
   is white in light and the page colour in dark (`--theme-pill-knob`, `--theme-pill-ring` to
   change them).
3. Add `var(--theme-pill-room,0px)` to the top padding of every screen's header, so its own
   buttons sit below the pill. Or put the pill in the header: `<AppTheme pill="inline">` in the
   layout and `<AppThemePill />` in the header.
4. Put `<ThemeEntry />` in the app's Settings screen. It must sit inside the app's `AppTheme`
   (every app layout has one). It is one "Follow my phone" switch.

## How it works
- `ThemePill` (`AppTheme` renders it): one tap picks light or dark. Until then the app follows
  the phone (`usePrefersDark`). The knob's place is set in `globals.css` from the page's
  colours, so it is right from the first paint.
- `<html data-theme="light|dark">` holds the choice for the app on screen; no attribute follows
  the phone. `globals.css` sets `color-scheme` from it, and `light-dark()` picks the colour.
- First paint: `themeBootScript` in the root layout's `<head>` reads this phone's copy
  (`localStorage['theme:<slug>']`) for the app in the address. Our Hub and sign-in use `shell`.
- `AppTheme` → `useThemeChoice` re-applies the copy when moving between apps, loads the saved
  choice (`theme.actions.ts`) and takes it when it differs (picked on another device), unless the
  person just picked here. Picking applies at once, then saves.
- Signed out (the sign-in screen), loading gives nothing and the phone's copy stands.

## Data
- Column `core.user_app_prefs.theme`: `system` (default), `light` or `dark`. One row per person
  per app; RLS lets each person write only their own rows. Nothing is ever deleted.
- Tests: memory repository and fakes; pgTAP `004-core-theme-choice`.
