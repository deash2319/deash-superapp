# ADR-0026: Glass covers every app
Date: 2026-12-29 · Status: accepted

Context: Glass (ADR-0025) stopped at the hub, so opening an app dropped back to Classic. Deon wants the look to stay on throughout, with each app's content, accent colours and fonts kept.

Options:
- A) A second full set of colours in every app's theme file.
- B) One shared Glass file over the shared tokens and surfaces, plus a few lines per app for its own surfaces.
- C) Show the apps inside the hub's pages.

Decision: B.
- `src/lib/glass/glass.css` restyles the shared tokens, `Card`, bars and sheets of every screen inside `AppSidebarFrame`. Sign-in and the guest page have no frame, so they never change.
- The backdrop and what falls are mounted once, in the root layout, above the hub and the apps.
- From 1024 px the slim rail replaces the sidebar (ADR-0021). An app with tabs in its manifest shows them in the rail, under its icon, while it is open.
- One light or dark choice, the hub's, covers every app while in Glass. Classic keeps one per app (ADR-0012), still there after switching back.
- Pages, tab bars, cards and form fields the apps each had a copy of are now shared (`src/lib/ui`), because Glass has to reach all of them.
- Phones get thicker, plainer glass.
- Bars are solid (Deon, 2 Jan 2027). On a phone they fill the bottom edge; they float only on a laptop.

There is no per-app switch: all apps moved together, and an app needs no line of its own to be in Glass.

Consequences: a change to Glass is made once, and a new app gets it by using the shared pieces. A screen that copies their classes instead will look wrong in Glass. Every app screen now has two looks to check. C would have cost each app its own icon; A would have meant six copies. To undo: delete `src/lib/glass`, the rail and the style setting.
