import { describe, expect, it } from 'vitest'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { createMemoryMemberRepository } from './calendar-member.memory-repository'
import { setUpBadges } from './calendar-set-up-badges.use-case'

const counter = () => {
  let next = 0
  return () => `id-${(next += 1)}`
}

const members = createMemoryMemberRepository([
  { id: 'u1', name: 'Deon' },
  { id: 'u2', name: '  Ash ' },
])

describe('setUpBadges', () => {
  it('gives a new household a badge per member and the shared one', async () => {
    const badges = createMemoryBadgeRepository()
    await setUpBadges({ badges, members, newId: counter() })()
    expect(await badges.listLive()).toEqual([
      { id: 'id-1', memberId: 'u1', name: 'deon', colour: '#1F8A70', position: 0 },
      { id: 'id-2', memberId: 'u2', name: 'ash', colour: '#5B5FEF', position: 1 },
      { id: 'id-3', memberId: null, name: 'us', colour: '#C9A036', position: 2 },
    ])
  })

  it('adds nothing when everyone already has a badge', async () => {
    const badges = createMemoryBadgeRepository()
    const setUp = setUpBadges({ badges, members, newId: counter() })
    await setUp()
    expect(await setUp()).toEqual([])
    expect(await badges.listLive()).toHaveLength(3)
  })

  it('adds only the missing badges, after the existing ones', async () => {
    const badges = createMemoryBadgeRepository([
      { id: 'old', memberId: 'u1', name: 'deon', colour: '#000000', position: 4 },
    ])
    const added = await setUpBadges({ badges, members, newId: counter() })()
    expect(added).toEqual([
      { id: 'id-1', memberId: 'u2', name: 'ash', colour: '#5B5FEF', position: 5 },
      { id: 'id-2', memberId: null, name: 'us', colour: '#C9A036', position: 6 },
    ])
  })

  it('names a member with no name "me"', async () => {
    const badges = createMemoryBadgeRepository()
    const nameless = createMemoryMemberRepository([{ id: 'u1', name: ' ' }])
    const [first] = await setUpBadges({ badges, members: nameless, newId: counter() })()
    expect(first?.name).toBe('me')
  })
})
