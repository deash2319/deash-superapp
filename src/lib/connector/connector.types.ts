import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'

/** Who Claude is acting for: one of us, in our household, with a client that is limited to `pins`. */
export type ConnectorViewer = {
  userId: string
  householdId: string
  client: SupabaseClient
}

/** What a tool gives Claude: an answer, or what went wrong in words it can act on. */
export type ToolAnswer = { ok: true; value: unknown } | { ok: false; message: string }

/**
 * One thing Claude may do. An app exports a list of these and adds it to `src/apps/mcp-tools.ts`.
 * No tool deletes anything (ADR-0035).
 */
export type ConnectorTool = {
  /** `verb_noun`, unique over all apps. */
  name: string
  title: string
  /** When to use it and what comes back: Claude reads this to choose. */
  description: string
  input: z.ZodObject
  /** True when it changes nothing. */
  isReadOnly: boolean
  /** `input` has already been checked against the schema. */
  run: (input: Record<string, unknown>, viewer: ConnectorViewer) => Promise<ToolAnswer>
}

/** Ties a tool's `run` to its own schema, so the input has its type and nothing is cast by hand. */
export const defineTool = <Input extends z.ZodObject>(
  tool: Omit<ConnectorTool, 'input' | 'run'> & {
    input: Input
    run: (input: z.output<Input>, viewer: ConnectorViewer) => Promise<ToolAnswer>
  },
): ConnectorTool => ({
  ...tool,
  run: (input, viewer) => tool.run(input as z.output<Input>, viewer),
})
