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
- Models: `gemini-3.8-flash`, then `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite` when one
  is rate limited, down or gone (`GEMINI_MODELS` in `gemini.provider.ts`). Every job uses this
  list. A rejected key (401/403) stops at the first model, since every model would say the same.
- When a call fails, `error.detail` names each model tried, its HTTP status and Google's own reason,
  such as `gemini-3.8-flash answered 400 (INVALID_ARGUMENT: API key not valid…)`. Each app logs it
  with `console.error`, so the reason shows in Vercel's Logs (Hobby keeps them for one hour).
- Free-tier requests may be used by Google to improve its products. Keep what is sent to what
  the task needs.
