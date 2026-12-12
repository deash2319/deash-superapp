# AI helper (`src/integrations/ai`)

Server-only access to Google Gemini (free tier), per ADR-0002. Apps never import this from
`domain/`, `application/` or `ui/`: they declare a port in `application/<slug>.ports.ts` and
build the adapter in `server/`, so tests use a fake and the provider can be swapped.

```ts
import { generateObject, generateText } from '@/integrations/ai/ai'

const result = await generateObject({ task: 'macros-estimate', system, messages, schema })
if (!result.ok) result.error.kind // 'not-configured' | 'rate-limited' | 'blocked' | 'invalid-output' | 'failed'
```

- `generateObject({ task, system?, messages, schema })` → `Result<z.output<schema>, AiError>`. The zod
  schema becomes Gemini's response schema, and the reply is validated against it.
- `generateText({ task, system?, messages })` → `Result<string, AiError>`.
- `messages` are `{ role: 'user' | 'model', text, images? }`; `images` are `{ mimeType, base64 }`.
- `rate-limited` comes from Google (429) or from our own guard (10 calls per task per minute per
  server instance); `retryAfterSeconds` is set when known. `not-configured` means
  `GEMINI_API_KEY` is missing on this deployment.
- Models: `gemini-3.8-flash`, falling back to `gemini-3.5-flash-lite` when the first is rate
  limited or down (`GEMINI_MODELS` in `gemini.provider.ts`).
- Free-tier requests may be used by Google to improve its products. Keep what is sent to what
  the task needs.
