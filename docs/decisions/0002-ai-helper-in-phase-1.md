# ADR-0002: AI helper moves from Phase 3 to Phase 1
Date: 2026-10-22 · Status: accepted

Context: AI should be usable from the first real app. Guiding rule #1 said no integrations until the shell + two apps ship, and the `ai` helper was a Phase 3 item.

Options:
- A) Keep it in Phase 3 and only add an AI-ready port to the apps.
- B) Build the `ai` helper at the start of Phase 1, right after the Phase 0 exit test.

Decision: B. The helper is server-only and provider-swappable, so it adds little coupling. Phase 0 is unchanged: the shell, auth, scaffold and install test still come first. Rule #1 becomes "…before adding any integration, except `ai`."

Consequences:
- Phase 1 starts with the helper (`src/integrations/ai`, zod-validated output, per-task provider, rate-limit guard). LOCKD Macros becomes Pilot A so food photo → calories is the first consumer.
- Apps depend on an AI port in `application/ports.ts`; tests use a fake; the Gemini adapter is swappable.
- AI-filled values are always editable and marked (`estimate_source`: `manual` | `ai`; optional `ai_confidence`).
- To watch: Gemini free-tier rate limits, and whether free-tier inputs may be used to improve Google products (food photos are personal data) — check current terms before shipping. MCP, Telegram bot and ComfyUI stay in Phase 3.
- n8n was considered and parked (see Parking lot in `02-roadmap.md`).
