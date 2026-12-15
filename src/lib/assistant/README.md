# Our Hub assistant (`src/lib/assistant`)

Ask on Our Hub (`/ask`) answers questions from the apps' data. This folder holds the logic; the Gemini adapter, queries, actions and screens are in `src/app/(shell)/(hub)/ask/`.

- **Answering** (`assistant-ask.use-case.ts`): one AI call picks the reads a question needs, the server runs only those as the signed-in person (RLS decides what they see), a second call answers from them. It returns a trace of how it went (reads asked for and run, sizes, timings, which step failed and why) that never holds the data read.
- **Who is asking** (ADR-0013): the answer prompt names the asker and the other person (`context.people`). A read that returns both people's data labels it, as `{ asker, otherPerson: { name, … } }`; Money reads only the asker's own and shared data.
- **Prompts** (`assistant-prompts.ts`): `PROMPT_VERSION` is saved with every attempt; change it when a prompt's wording changes.
- **Saved chats** (ADR-0014): each person's chats are private (`owner_id`, ADR-0008). `askInSession` saves the question first, then the answer, then a record of the attempt; follow-ups take earlier answered turns from the saved chat. `retryOf` asks a chat's unanswered last question again.

| Table | One row per | Private |
| --- | --- | --- |
| `core.assistant_sessions` | chat (title, time zone, message count) | yes |
| `core.assistant_messages` | question or answer, in order | yes |
| `core.assistant_runs` | attempt at an answer, with its trace | yes |

Deletes are soft (ADR-0003): a deleted chat keeps its messages and comes back with Undo. The in-memory repository (`assistant-session.memory-repository.ts`) is for tests; without Supabase settings nobody is signed in, so Ask isn't available.
