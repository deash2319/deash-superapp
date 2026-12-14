import { describe, expect, it } from 'vitest'
import { markSeen } from './calendar-mark-seen.use-case'
import { createMemorySeenRepository } from './calendar-seen.memory-repository'

describe('markSeen', () => {
  it('remembers the events this person has acknowledged', async () => {
    const seen = createMemorySeenRepository()
    expect(await markSeen({ seen })(['e1', 'e2'])).toEqual({ ok: true, value: undefined })
    expect(await seen.listSeenEventIds()).toEqual(['e1', 'e2'])
  })

  it('refuses an empty list', async () => {
    expect(await markSeen({ seen: createMemorySeenRepository() })([])).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
