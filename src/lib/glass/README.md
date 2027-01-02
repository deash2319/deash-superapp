# Glass (`src/lib/glass`)

The second look of Our Hub and every app (ADR-0025, ADR-0026): translucent cards over a landscape, with something falling. Which look is on is a setting per person and per screen (`src/lib/hub-prefs`).

- **`glass.css`** gives the shared tokens and surfaces other values while `<html data-hub-style="glass">`. No component asks which look is on.
- **`GlassScene`** is the picture, its veil and what falls. The root layout holds the only one, so it carries on from screen to screen. It draws and downloads nothing unless a screen inside `AppSidebarFrame` (`data-glass-ground`) is showing in Glass: sign-in and the guest page never are.
- **Bent edges** (`useGlassLenses`) are an SVG filter on cards and the rail, in Chromium on a laptop only. Elsewhere the plain blur stays. Phones get thicker, plainer glass so scrolling stays smooth.

## What a screen uses

| Use | For | In Glass |
|---|---|---|
| `Card` | content on a surface | glass with a lit edge |
| `Card isDense` | a table or a long list | thicker glass |
| `GlassPanel`, `AppPage isPanel` | loose rows and text with no card in Classic | a thick sheet behind them; nothing moves, and Classic shows nothing |
| `BottomBar`, `data-above-bar` | bars at the bottom, and strips kept above them | solid; they float on a laptop, and on a phone they fill the bottom edge |
| `glass-fill` (class) | an outlined button or chip that can sit straight on the picture | glass behind it |
| `bg-field` | something typed in | see-through on a card, solid in a sheet |

A column of cards with no panel gets the veil a little stronger behind it, so the words between cards can be read. A card inside a card, a panel or a sheet is a flat tint. Sheets stay solid.

An app keeps its accents, charts and fonts. Tokens of its own that are surfaces get a Glass value in its theme file, under `:root[data-hub-style='glass'] [data-app='<slug>']`.

Never put `backdrop-filter` on something that holds a fixed bar or a sheet: they would be placed inside it, not in the window.
