# ADR-0014: Ask keeps each person's chats, privately
Date: 2026-12-14 · Status: proposed

Context: Our Hub's Ask held a chat only in the screen; leaving the page lost it, and when an answer was wrong or the AI failed there was nothing to look at afterwards. Deon wants the history saved, one row per chat with its conversation, and said the history is private: each of us sees only our own chats. Answers can quote either person's app data, and Money's Mine rows are private (ADR-0008), so a chat can hold things the other person must not read.

Options for privacy:
- A) Household rows, like most tables. Both of us would read each other's questions and answers, including what Ask read from the asker's private Money rows.
- B) Private rows with `owner_id` (ADR-0008). Only the asker reads, adds to or changes their chats.

Options for the shape:
- A) One row per chat with the whole conversation in a JSON column. One write per turn, but the whole row is rewritten each time, a half-saved turn is hard to spot, and nothing can be counted or checked.
- B) A chat row plus one row per message, plus one row per attempt at an answer. More rows, but every message is checked by the database and a failed attempt keeps its own record.

Decision: privacy B, shape B, in `core` (Ask belongs to Our Hub, not one app).
- `core.assistant_sessions` is one row per chat: title (the first question, cut short, until renamed), the asker's time zone, and a message count and last-message time kept by a trigger so the list needs no join.
- `core.assistant_messages` holds each question and answer with its place in the chat. An answer names its question (`reply_to_id`); a question saved without an answer is how the screen knows to offer "Try again". What an answer read is kept as the labels shown under it.
- `core.assistant_runs` records each attempt: status, which step failed and the AI helper's reason, the prompt version, which reads the AI asked for and which ran, how big each read was and how long each step took. It never keeps what a read returned, because that can be the other person's data or private Money rows.
- All three have `owner_id` with the ADR-0008 policies (owner and still in the household), no DELETE (ADR-0003), and composite foreign keys on `(id, owner_id)` so a message or run can only join its owner's chat.
- Earlier turns sent with a follow-up are read from the saved chat on the server; the phone no longer sends them.

Consequences: Deleting a chat only hides it; its messages stay, and Undo brings it back. The AI helper doesn't report the model name or token counts, so runs don't have them yet; adding them means changing `src/integrations/ai` first. Backups taken with the service role still contain everyone's chats. Who is asking and which household data each app's reads may show is a separate change.
