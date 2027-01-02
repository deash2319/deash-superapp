import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/session', () => ({ refreshSession: vi.fn() }))

const { config } = await import('./proxy')

/** Whether the sign-in check runs for a path, read from the matcher as Next reads it. */
const isChecked = (path: string) =>
  config.matcher.some((pattern) => new RegExp(`^${pattern}$`).test(path))

describe('proxy matcher', () => {
  it('proxy lets /rsvp through without a session', () => {
    expect(isChecked('/rsvp')).toBe(false)
    expect(isChecked('/rsvp/anything')).toBe(false)
  })

  it('lets friends’ apps reach their one route, and nothing beside it', () => {
    expect(isChecked('/api/friends')).toBe(false)
    expect(isChecked('/api/friends/anything')).toBe(true)
    expect(isChecked('/api/friendsx')).toBe(true)
    expect(isChecked('/api')).toBe(true)
    expect(isChecked('/fitness/friends')).toBe(true)
  })

  it('lets Claude’s connector reach its route and find its sign-in, and nothing beside them', () => {
    expect(isChecked('/api/mcp')).toBe(false)
    expect(isChecked('/.well-known/oauth-protected-resource')).toBe(false)
    expect(isChecked('/.well-known/oauth-protected-resource/api/mcp')).toBe(false)
    expect(isChecked('/api/mcp/anything')).toBe(true)
    expect(isChecked('/api/mcpx')).toBe(true)
    expect(isChecked('/.well-known/anything')).toBe(true)
    expect(isChecked('/oauth/consent')).toBe(true)
  })

  it('still checks the apps, and paths that only start with rsvp', () => {
    expect(isChecked('/wedding')).toBe(true)
    expect(isChecked('/wedding/guests')).toBe(true)
    expect(isChecked('/rsvpx')).toBe(true)
  })
})
