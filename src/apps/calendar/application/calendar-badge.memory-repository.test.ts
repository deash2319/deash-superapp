import { describe, expect, it } from 'vitest'
import type { Badge } from '../domain/calendar-badge.entity'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'

const badge = (id: string, position: number, name = id): Badge => ({
  id,
  memberId: null,
  name,
  colour: '#1f8a70',
  position,
})

describe('memory badge repository', () => {
  it('lists badges in their order', async () => {
    const badges = createMemoryBadgeRepository([badge('second', 1), badge('first', 0)])
    expect((await badges.listLive()).map((item) => item.id)).toEqual(['first', 'second'])
  })

  it('adds badges and updates only ones it has', async () => {
    const badges = createMemoryBadgeRepository()
    await badges.add(badge('b1', 0))
    await badges.update(badge('b1', 0, 'renamed'))
    await badges.update(badge('missing', 1))
    expect(await badges.listLive()).toEqual([badge('b1', 0, 'renamed')])
  })
})
