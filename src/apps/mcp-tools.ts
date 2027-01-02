import 'server-only'
import { z } from 'zod'
import { defineTool, type ConnectorTool } from '@/lib/connector/connector.types'
import { pinsTools } from './pins'

const whoAmI = defineTool({
  name: 'who_am_i',
  title: 'Who am I',
  description: 'Checks the connection. Says whose account this is connected to.',
  input: z.strictObject({}),
  isReadOnly: true,
  run: async (_, { userId, householdId }) => ({ ok: true, value: { userId, householdId } }),
})

/**
 * Everything Claude can do through the connector. An app joins by exporting its tools from
 * `index.ts` (built in `server/<slug>.tools.ts`) and adding one line here. An app whose schema is
 * not in `gate.limit_connectors` is refused by the database, so a new app needs both (ADR-0035).
 */
export const mcpTools: readonly ConnectorTool[] = [whoAmI, ...pinsTools]
