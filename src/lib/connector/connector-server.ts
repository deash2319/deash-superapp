import 'server-only'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { readConnectorViewer } from './connector-viewer'
import type { ConnectorTool, ConnectorViewer, ToolAnswer } from './connector.types'

/** The path of the connector, and so of the address each of us gives Claude. */
export const CONNECTOR_PATH = '/api/mcp'
export const METADATA_PATH = '/.well-known/oauth-protected-resource'

const INSTRUCTIONS =
  'The private superapp of two people. Act only on what the person in the chat asked for. ' +
  'Nothing here deletes; say so if asked to delete, and point to the app.'

const toResult = (answer: ToolAnswer) => ({
  content: [
    { type: 'text' as const, text: answer.ok ? JSON.stringify(answer.value) : answer.message },
  ],
  ...(!answer.ok && { isError: true }),
})

const buildServer = (tools: readonly ConnectorTool[], viewer: ConnectorViewer) => {
  const server = new McpServer(
    { name: 'deash-superapp', version: '1.0.0' },
    { instructions: INSTRUCTIONS },
  )
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        annotations: {
          readOnlyHint: tool.isReadOnly,
          destructiveHint: false,
          openWorldHint: false,
        },
      },
      async (input) => {
        try {
          return toResult(await tool.run(input as Record<string, unknown>, viewer))
        } catch (error) {
          // The reason is for our logs; Claude only needs to know that trying again may help.
          console.error(`connector ${tool.name}:`, error instanceof Error ? error.message : error)
          return toResult({
            ok: false,
            message: 'Something went wrong on our side. Try once more.',
          })
        }
      },
    )
  }
  return server
}

/** Tells a connector with no valid token where to sign in (RFC 9728). */
const signInFirst = (request: Request) => {
  const metadata = new URL(`${METADATA_PATH}${CONNECTOR_PATH}`, request.url).href
  return Response.json(
    { error: 'invalid_token' },
    {
      status: 401,
      headers: {
        'www-authenticate': `Bearer error="invalid_token", resource_metadata="${metadata}"`,
      },
    },
  )
}

/**
 * Answers one request from Claude. Every request says who it is for with its own token and nothing
 * is kept between two, so any server can answer any of them.
 */
export const answerConnector = async (
  request: Request,
  tools: readonly ConnectorTool[],
): Promise<Response> => {
  const viewer = await readConnectorViewer(request)
  if (!viewer) return signInFirst(request)
  return createMcpHandler(() => buildServer(tools, viewer), {
    onerror: (error) => console.error('connector:', error.message),
  }).fetch(request)
}

/** Which sign-in the connector trusts: our own Supabase project. */
export const connectorMetadata = (request: Request, supabaseUrl: string) => ({
  resource: new URL(CONNECTOR_PATH, request.url).href,
  authorization_servers: [`${supabaseUrl}/auth/v1`],
  bearer_methods_supported: ['header'],
  resource_name: 'Our Hub',
})
