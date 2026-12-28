# Hub settings (`src/lib/hub-prefs`)

How each person has set up Our Hub (ADR-0025), one private row in `core.hub_prefs`: the style and the widgets for laptop and for phone, the backdrop and what falls.

- **Look** (`HubLook`): Classic or Glass per screen, `backdrop`, `effect`. This browser keeps a copy (`localStorage['hub-look']`). `hubLookBootScript()` in the root layout puts it on `<html>` as `data-hub-style` and `data-hub-backdrop` before the first paint; `hub-glass.css` reads those. The hub layout reads the saved look and `HubLookKeeper` takes it over when it differs.
- **Laptop** means 1024 px and up (`LAPTOP_QUERY`, ADR-0021).
- **Saving** writes only the columns that changed, so a phone and a laptop never overwrite each other.
- **Reading** never fails the page: with no row, or a failed read, the hub shows its starting page.

Adding a backdrop: put `<id>.webp` and `<id>-thumb.webp` in `public/hub/`, add the id to `HUB_BACKDROPS` and `HUB_BACKDROP_INFO`, and one rule to `hub-glass.css`. No migration. `valley.webp` is "Tunnel View, Yosemite, on a snowy morning" by rjshade, CC BY 2.0, credited in Settings; the other three were drawn for this repo.
