# ADR-0025: The hub home is made of widgets, in a style each person picks
Date: 2026-12-28 · Status: proposed

Context: The hub home only links to apps. Deon wants numbers, graphs and quick actions there, in a new Glass look, while Ash keeps today's page. Laptop and phone should be able to differ.

Options:
- A) Fixed cards, with a second home page for Glass.
- B) A grid of widgets that apps export, drawn in one of two styles, saved per person per screen.
- C) Embed app screens in the hub.

Decision: B. Apps export widgets the way they export Ask sources. A style only changes tokens, surfaces, sidebar and backdrop. Settings live in `core.hub_prefs`, one row per person; daily moods in `core.moods`, seen by both.

- Laptop means 1024 px and up, as in ADR-0021. Nobody's saved row means Classic on both screens, with a starting layout that matches the page before this change.
- This browser keeps a copy of the style and a small script applies it before the first paint, as light and dark do (ADR-0012), so Glass never flashes Classic first. The saved choice wins when they differ.
- Widgets read as the signed-in person, so RLS and ADR-0013 decide what shows.

Consequences: A new widget is one file and one export, and works in both styles. The home page now depends on several apps' reads, so each widget loads and fails alone. Two styles mean two looks to check: every widget is tested in Classic and Glass, on laptop and phone. To undo Glass, delete its tokens and the style setting; the widgets stay.
