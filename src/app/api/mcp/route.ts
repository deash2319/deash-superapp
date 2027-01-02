import { mcpTools } from '@/apps/mcp-tools'
import { answerConnector } from '@/lib/connector/connector-server'

/**
 * The address each of us gives Claude. It is let through in `src/proxy.ts` and checks its own
 * token (ADR-0035).
 */
const answer = (request: Request) => answerConnector(request, mcpTools)

export const GET = answer
export const POST = answer
export const DELETE = answer
