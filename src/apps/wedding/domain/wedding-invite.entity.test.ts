import { describe, expect, it } from 'vitest'
import {
  GUEST_FILTER_LABELS,
  dietaryText,
  guestsOf,
  inviteDraftSchema,
  isNotInviting,
  isSeatable,
  matchesFilter,
  type Guest,
  type Invite,
} from './wedding-invite.entity'

const invite = (overrides: Partial<Invite> = {}): Invite => ({
  id: 'i1',
  name: 'Sample family',
  attendsChurch: true,
  attendsDinner: true,
  rsvp: 'waiting',
  dietary: [],
  dietaryOther: null,
  notes: null,
  ...overrides,
})

const guest = (id: string, inviteId: string, position: number): Guest => ({
  id,
  inviteId,
  name: id,
  position,
  tableId: null,
  seatedAt: null,
})

const draft = {
  name: ' Sample family ',
  attendsChurch: true,
  attendsDinner: false,
  rsvp: 'yes' as const,
  dietary: ['halal' as const, 'halal' as const],
  dietaryOther: '  ',
  notes: 'Plus-one maybe',
  guestNames: ['Ana', 'Ben'],
}

describe('invite drafts', () => {
  it('trims names, drops repeated needs and turns blank text into nothing', () => {
    const parsed = inviteDraftSchema.parse(draft)
    expect(parsed).toMatchObject({ name: 'Sample family', dietary: ['halal'], dietaryOther: null })
    expect(parsed.notes).toBe('Plus-one maybe')
  })

  it('needs a name and at least one person', () => {
    expect(inviteDraftSchema.safeParse({ ...draft, name: ' ' }).success).toBe(false)
    expect(inviteDraftSchema.safeParse({ ...draft, guestNames: [] }).success).toBe(false)
    expect(inviteDraftSchema.safeParse({ ...draft, guestNames: [''] }).success).toBe(false)
  })

  it('takes only the listed dietary needs and RSVPs', () => {
    expect(inviteDraftSchema.safeParse({ ...draft, dietary: ['keto'] }).success).toBe(false)
    expect(inviteDraftSchema.safeParse({ ...draft, rsvp: 'unsure' }).success).toBe(false)
  })
})

describe('invite rules', () => {
  it('knows who is not invited and who can be seated', () => {
    expect(isNotInviting(invite({ attendsChurch: false, attendsDinner: false }))).toBe(true)
    expect(isNotInviting(invite())).toBe(false)
    expect(isSeatable(invite())).toBe(true)
    expect(isSeatable(invite({ rsvp: 'no' }))).toBe(false)
    expect(isSeatable(invite({ attendsDinner: false }))).toBe(false)
  })

  it('filters the guest list', () => {
    const churchOnly = invite({ attendsDinner: false })
    const neither = invite({ attendsChurch: false, attendsDinner: false })
    expect(matchesFilter(churchOnly, 'church')).toBe(true)
    expect(matchesFilter(churchOnly, 'dinner')).toBe(false)
    expect(matchesFilter(neither, 'not-inviting')).toBe(true)
    expect(matchesFilter(neither, 'all')).toBe(true)
    expect(GUEST_FILTER_LABELS['not-inviting']).toBe('Not inviting')
  })

  it('lists an invite’s people in order', () => {
    const guests = [guest('b', 'i1', 1), guest('x', 'i2', 0), guest('a', 'i1', 0)]
    expect(guestsOf('i1', guests).map((each) => each.id)).toEqual(['a', 'b'])
  })

  it('writes dietary needs as one line', () => {
    expect(dietaryText(invite({ dietary: ['vegetarian', 'no_peanuts'] }))).toBe(
      'Vegetarian · No peanuts',
    )
    expect(dietaryText(invite({ dietary: ['halal'], dietaryOther: 'No shellfish' }))).toBe(
      'Halal · No shellfish',
    )
    expect(dietaryText(invite())).toBeNull()
  })
})
