// @vitest-environment node
import { expect, it } from 'vitest'
import type { ConnectorViewer } from '@/lib/connector/connector.types'
import { mcpTools } from './mcp-tools'

it('has tools with names of their own, a description, and no delete', () => {
  expect(new Set(mcpTools.map(({ name }) => name)).size).toBe(mcpTools.length)
  for (const { name, description } of mcpTools) {
    expect(name).toMatch(/^[a-z]+(_[a-z]+)+$/)
    expect(name).not.toMatch(/delete|remove|approve|reject/)
    expect(description.length).toBeGreaterThan(20)
  }
})

it('says whose account it is', async () => {
  const viewer = { userId: 'me', householdId: 'home' } as ConnectorViewer
  const tool = mcpTools.find(({ name }) => name === 'who_am_i')
  expect(await tool?.run({}, viewer)).toEqual({
    ok: true,
    value: { userId: 'me', householdId: 'home' },
  })
})
