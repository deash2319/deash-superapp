import { expect, it } from 'vitest'
import { isClaudeCallback } from './connector-origins'

it('takes Claude’s own address, with its code', () => {
  expect(isClaudeCallback('https://claude.ai/api/mcp/auth_callback?code=a&state=b')).toBe(true)
  expect(isClaudeCallback('https://claude.com/api/mcp/auth_callback')).toBe(true)
})

it.each([
  'https://claude.ai.evil.test/api/mcp/auth_callback',
  'https://claude.ai/somewhere?next=/api/mcp/auth_callback',
  'https://claude.ai@evil.test/api/mcp/auth_callback',
  'https://me@claude.ai/api/mcp/auth_callback',
  'http://claude.ai/api/mcp/auth_callback',
  '/api/mcp/auth_callback',
  '',
])('refuses %s', (address) => {
  expect(isClaudeCallback(address)).toBe(false)
})
