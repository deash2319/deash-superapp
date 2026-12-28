# Hub widgets (`src/lib/hub-widgets`)

The hub's home is a grid of widgets (ADR-0025). This folder holds what a widget is and the pieces every widget is built from; the page itself is in `src/app/(shell)/(hub)/`.

## Adding one
1. Write `src/apps/<slug>/ui/widgets/<slug>-<name>.widget.tsx`, exporting a `HubWidget`: an id (`<slug>.<name>`, never changed once live), a name, one line of description, a group, the sizes it looks right in, and a `Body`.
2. Add it to the app's `<slug>Widgets` list in `index.ts`, and that list to `src/apps/widget-sources.ts` if the app is new there.
3. Test it in four combinations: Classic and Glass, each on laptop and phone.

Every app gets a link widget from its manifest, with nothing to write.

## Rules
- `Body` is a server component. It reads through the app's own repositories as the signed-in person, so RLS and ADR-0013 decide what shows. It throws when a read fails; the page shows "couldn't load" for that widget only.
- Put the content in `HubWidgetCard`. Colours come from `--hub-*` tokens, plus the app's own `--app-*` tokens inside an element with `data-app="<slug>"`. Never check which style is on.
- Never assume a width. The slot is a container (`@container`), so use container queries.

| Size | Laptop (12 columns) | Phone (6 columns) |
| --- | --- | --- |
| mini | 2 | 2 |
| small | 3 | 3 |
| medium | 4 | 6 |
| wide | 6 | 6 |
| large | 8 | 6 |
| full | 12 | 6 |
