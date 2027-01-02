// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { answerConnector, connectorMetadata } from './connector-server'
import { readConnectorViewer } from './connector-viewer'
import { defineTool, type ConnectorViewer } from './connector.types'

vi.mock('./connector-viewer', () => ({ readConnectorViewer: vi.fn() }))

const VIEWER = { userId: 'me', householdId: 'home', client: {} } as ConnectorViewer
const greet = defineTool({
  name: 'greet',
  title: 'Greet',
  description: 'Says hello.',
  input: z.strictObject({ name: z.string().min(2) }),
  isReadOnly: true,
  run: async ({ name }, viewer) => {
    if (name === 'boom') throw new Error('secret reason')
    return name === 'no'
      ? { ok: false, message: 'Not that one.' }
      : { ok: true, value: { hello: name, from: viewer.userId } }
  },
})

const send = (method: string, params: object = {}) =>
  answerConnector(
    new Request('https://app.test/api/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: 'Bearer a.b.c',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }),
    [greet],
  )
/** The one JSON message of an answer, whether it came whole or as an event stream. */
const read = async (response: Response) => {
  const text = await response.text()
  const line = text.split('\n').find((part) => part.startsWith('data: '))
  return JSON.parse(line ? line.slice(6) : text)
}
const call = async (name: string) =>
  (await read(await send('tools/call', { name: 'greet', arguments: { name } }))).result

beforeEach(() => {
  vi.mocked(readConnectorViewer).mockResolvedValue(VIEWER)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('answerConnector', () => {
  it('starts a conversation and lists the tools, marked as changing nothing', async () => {
    const start = await send('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'Claude', version: '1' },
    })
    expect((await read(start)).result.serverInfo.name).toBe('deash-superapp')
    const { tools } = (await read(await send('tools/list'))).result
    expect(tools).toMatchObject([
      { name: 'greet', annotations: { readOnlyHint: true, destructiveHint: false } },
    ])
    expect(tools[0].inputSchema.properties).toHaveProperty('name')
  })

  it('runs a tool as the person the token is for', async () => {
    const { content, isError } = await call('Sam')
    expect(JSON.parse(content[0].text)).toEqual({ hello: 'Sam', from: 'me' })
    expect(isError).toBeFalsy()
  })

  it('passes on what a tool refuses, and input that does not fit', async () => {
    expect(await call('no')).toMatchObject({ isError: true, content: [{ text: 'Not that one.' }] })
    expect((await call('x')).isError).toBe(true)
  })

  it('keeps the reason for a failure to itself', async () => {
    const { content, isError } = await call('boom')
    expect(isError).toBe(true)
    expect(content[0].text).not.toContain('secret')
  })

  it('sends anyone without a valid token to sign in, and says nothing of the tools', async () => {
    vi.mocked(readConnectorViewer).mockResolvedValue(null)
    const response = await send('tools/list')
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toContain(
      'resource_metadata="https://app.test/.well-known/oauth-protected-resource/api/mcp"',
    )
    expect(await response.text()).not.toContain('greet')
  })
})

it('says which sign-in to use', () => {
  const request = new Request('https://app.test/.well-known/oauth-protected-resource')
  expect(connectorMetadata(request, 'https://x.supabase.co')).toMatchObject({
    resource: 'https://app.test/api/mcp',
    authorization_servers: ['https://x.supabase.co/auth/v1'],
  })
})
