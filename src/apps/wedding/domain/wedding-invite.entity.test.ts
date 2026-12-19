import { describe, expect, it } from 'vitest'
import {
  GUEST_FILTER_LABELS,
  NEW_GUEST_FIELDS,
  dietaryText,
  guestsOf,
  inviteDraftSchema,
  isNotInviting,
  isSeatable,
  matchesFilter,
  type Guest,
} from './wedding-invite.entity'

const guest = (
  id: string,
  inviteId: string,
  position: number,
  overrides: Partial<Guest> = {},
): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId,
  name: id,
  position,
  ...overrides,
})

const person = { name: 'Ana', attendsChurch: true, attendsDinner: false, rsvp: 'yes' as const }
const draft = {
  name: ' Sample family ',
  dietary: ['halal' as const, 'halal' as const],
  dietaryOther: ' ',
  notes: 'Plus-one maybe',
  people: [person, { ...person, name: ' Ben ', rsvp: 'maybe' as const }],
}

describe('invite drafts', () => {
  it('trims names, drops repeated needs and turns blank text into nothing', () => {
    const parsed = inviteDraftSchema.parse(draft)
    expect(parsed.name).toBe('Sample family')
    expect(parsed.dietary).toEqual(['halal'])
    expect(parsed.dietaryOther).toBeNull()
    expect(parsed.people[1]).toEqual({ ...person, name: 'Ben', rsvp: 'maybe' })
  })

  it('needs a name and at least one person', () => {
    expect(inviteDraftSchema.safeParse({ ...draft, name: ' ' }).success).toBe(false)
    expect(inviteDraftSchema.safeParse({ ...draft, people: [] }).success).toBe(false)
  })

  it('takes only the listed dietary needs and RSVPs', () => {
    expect(inviteDraftSchema.safeParse({ ...draft, dietary: ['keto'] }).success).toBe(false)
    expect(
      inviteDraftSchema.safeParse({ ...draft, people: [{ ...person, rsvp: 'unsure' }] }).success,
    ).toBe(false)
  })
})

describe('guest rules', () => {
  it('knows who is not invited and who can be seated', () => {
    expect(isNotInviting(guest('a', 'i', 0, { attendsChurch: false, attendsDinner: false }))).toBe(
      true,
    )
    expect(isNotInviting(guest('a', 'i', 0))).toBe(false)
    expect(isSeatable(guest('a', 'i', 0))).toBe(true)
    expect(isSeatable(guest('a', 'i', 0, { rsvp: 'maybe' }))).toBe(true)
    expect(isSeatable(guest('a', 'i', 0, { rsvp: 'no' }))).toBe(false)
    expect(isSeatable(guest('a', 'i', 0, { attendsDinner: false }))).toBe(false)
  })

  it('filters groups by anyone in them', () => {
    const mixed = [
      guest('a', 'i', 0, { attendsDinner: false }),
      guest('b', 'i', 1, { attendsChurch: false }),
    ]
    const neither = [guest('c', 'j', 0, { attendsChurch: false, attendsDinner: false })]
    expect(matchesFilter(mixed, 'church')).toBe(true)
    expect(matchesFilter(mixed, 'dinner')).toBe(true)
    expect(matchesFilter(mixed, 'not-inviting')).toBe(false)
    expect(matchesFilter(neither, 'not-inviting')).toBe(true)
    expect(matchesFilter(neither, 'dinner')).toBe(false)
    expect(matchesFilter(neither, 'all')).toBe(true)
    expect(GUEST_FILTER_LABELS['not-inviting']).toBe('Not inviting')
  })

  it('lists a group’s people in order', () => {
    const guests = [guest('b', 'i1', 1), guest('x', 'i2', 0), guest('a', 'i1', 0)]
    expect(guestsOf('i1', guests).map((each) => each.id)).toEqual(['a', 'b'])
  })

  it('writes dietary needs as one line', () => {
    expect(dietaryText({ dietary: ['vegetarian', 'no_peanuts'], dietaryOther: null })).toBe(
      'Vegetarian · No peanuts',
    )
    expect(dietaryText({ dietary: ['halal'], dietaryOther: 'No shellfish' })).toBe(
      'Halal · No shellfish',
    )
    expect(dietaryText({ dietary: [], dietaryOther: null })).toBeNull()
  })
})
