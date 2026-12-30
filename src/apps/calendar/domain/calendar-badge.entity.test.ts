import { describe, expect, it } from 'vitest'
import {
  badgeChangeSchema,
  inkOn,
  isSharedBadge,
  ownBadgeId,
  sortBadges,
  tint,
  type Badge,
} from './calendar-badge.entity'

const badge = (over: Partial<Badge>): Badge => ({
  id: 'b',
  memberId: 'u',
  name: 'ash',
  colour: '#1f8a70',
  position: 0,
  ...over,
})

describe('badges', () => {
  it('knows the shared badge', () => {
    expect(isSharedBadge(badge({ memberId: null }))).toBe(true)
    expect(isSharedBadge(badge({}))).toBe(false)
  })

  it('sorts by position', () => {
    const sorted = sortBadges([badge({ id: 'b', position: 2 }), badge({ id: 'a', position: 1 })])
    expect(sorted.map((b) => b.id)).toEqual(['a', 'b'])
  })

  it('knows whose badge is whose, and falls back to the first', () => {
    const badges = [
      badge({ id: 'us', memberId: null, position: 2 }),
      badge({ id: 'mine', memberId: 'me', position: 1 }),
      badge({ id: 'theirs', memberId: 'them', position: 0 }),
    ]
    expect(ownBadgeId(badges, 'me')).toBe('mine')
    expect(ownBadgeId(badges, 'someone else')).toBe('theirs')
    expect(ownBadgeId([], 'me')).toBe('')
  })

  it('accepts six-digit colours only', () => {
    expect(badgeChangeSchema.safeParse({ colour: '#C9A036' }).success).toBe(true)
    expect(badgeChangeSchema.safeParse({ colour: 'gold' }).success).toBe(false)
    expect(badgeChangeSchema.safeParse({ name: '  ' }).success).toBe(false)
  })

  it('picks the text that can be read on a colour', () => {
    expect(inkOn('#5B5FEF')).toBe('light')
    expect(inkOn('#1F8A70')).toBe('dark')
    expect(inkOn('#ffd3ea')).toBe('dark')
    expect(inkOn('#ffdda2')).toBe('dark')
    expect(inkOn('#0B2A5B')).toBe('light')
  })

  it('makes a see-through version of a colour', () => {
    expect(tint('#1F8A70', 0.14)).toBe('rgba(31,138,112,0.14)')
  })
})
