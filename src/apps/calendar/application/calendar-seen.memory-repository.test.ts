import { describe, expect, it } from 'vitest'
import { createMemorySeenRepository } from './calendar-seen.memory-repository'

describe('memory seen repository', () => {
  it('starts from the seed and adds new ids once', async () => {
    const seen = createMemorySeenRepository(['e1'])
    await seen.markSeen(['e1', 'e2'])
    expect(await seen.listSeenEventIds()).toEqual(['e1', 'e2'])
  })
})
