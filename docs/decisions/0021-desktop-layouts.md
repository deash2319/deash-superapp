# ADR-0021: Desktop layouts inside the same app
Date: 2026-12-22 · Status: accepted

Context: On a laptop every mini-app shows its phone screens in a narrow column. The Wedding Planner is mostly desk work (about 180 people, seating, a budget), while Aligner, Macros and Fitness are recorded on the phone. Deon doesn't want to maintain two apps.

Options:
- A) Stretch the phone screens. Cheapest, but gives a wide phone list.
- B) One app, with a second layout for the screens that need it, sharing one hook of state and actions.
- C) A separate desktop site. Two codebases to keep in step.

Decision: B.
- From 1024 px, one shared sidebar moves between apps and shows the open app's tabs, from the same list as its bottom bar.
- A screen picks its layout from the window's width. Desktop has no features the phone lacks.
- The Wedding Planner is first. Other apps keep their phone layout, centred, until they need more.

Consequences: A changed screen can mean two layouts to update, but never two sets of rules. Tests cover both layouts. To undo it for a screen, delete its desktop view.

Amendment (Deon, 2026-12-29): in Glass, the slim rail replaces the sidebar in the apps too. An app's tabs sit in a panel beside it, which folds (ADR-0026).

Amendment (Deon, 2026-12-30): Calendar gets desktop layouts next. A person can keep the phone layout on a laptop. Layout never depends on Classic or Glass. A quicker way to do something with a mouse (dragging, clicking a slot) is allowed when the phone can do the same job another way.

Amendment (Deon, 2026-12-30): in Glass, the open app's tabs sit in the slim rail itself, under its icon, and always show. The panel beside it and its fold button are gone; the rail keeps its width.

Amendment (Deon, 2026-12-30): one app is for the laptop alone. Health looks back and plans over Macros and Fitness, so its pages need no phone layout, and it takes the two apps' place in the sidebar (ADR-0028). Anything recorded there can be recorded on the phone too, in Macros or Fitness.
