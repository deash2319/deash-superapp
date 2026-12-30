# ADR-0027: Moving a repeat, and holidays as constants
Date: 2026-12-30 · Status: proposed

Context: dragging needs one repeat to move without the rest, and the schema stores a repeat once with a list of skipped days. Public holidays have to show without becoming anyone's plans.

Options:
- A) A table of exceptions for each repeat. Complete, but every read, summary and widget has to join it.
- B) Moving one repeat skips its day and adds a one-off event. Holidays are a list in code, checked yearly.
- C) Holidays as imported events. They would count as plans, clash and fill the summaries.

Decision: B.

Consequences: no new table. A moved repeat no longer follows later changes to its series. Someone has to add each year's holidays; Settings shows how far they go. To undo: drop the drag code and the list.
