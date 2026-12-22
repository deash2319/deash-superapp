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

  it('still checks the apps, and paths that only start with rsvp', () => {
    expect(isChecked('/wedding')).toBe(true)
    expect(isChecked('/wedding/guests')).toBe(true)
    expect(isChecked('/rsvpx')).toBe(true)
  })
})
