import { describe, expect, it } from 'vitest'
import {
  GUEST_FILTER_LABELS,
  NEW_GUEST_FIELDS,
  answerFor,
  dietaryText,
  guestsOf,
  inviteDraftSchema,
  isInvitedTo,
  isNotInviting,
  isSeatable,
  matchesFilter,
  withAnswer,
  withInvitedAnswers,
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

const person = {
  id: null,
  name: 'Ana',
  attendsChurch: true,
  attendsDinner: false,
  churchRsvp: 'yes' as const,
  dinnerRsvp: 'waiting' as const,
}
const draft = {
  name: ' Sample family ',
  dietary: ['halal' as const, 'halal' as const],
  dietaryOther: ' ',
  notes: 'Plus-one maybe',
  people: [person, { ...person, name: ' Ben ', churchRsvp: 'maybe' as const }],
  removedIds: [],
}

describe('invite drafts', () => {
  it('trims names, drops repeated needs and turns blank text into nothing', () => {
    const parsed = inviteDraftSchema.parse(draft)
    expect(parsed.name).toBe('Sample family')
    expect(parsed.dietary).toEqual(['halal'])
    expect(parsed.dietaryOther).toBeNull()
    expect(parsed.people[1]).toEqual({ ...person, name: 'Ben', churchRsvp: 'maybe' })
  })

  it('takes a person with no change to their answers', () => {
    const { id, name, attendsChurch, attendsDinner } = person
    const unchanged = { id, name, attendsChurch, attendsDinner }
    expect(inviteDraftSchema.parse({ ...draft, people: [unchanged] }).people).toEqual([unchanged])
  })

  it('needs a name and at least one person', () => {
    expect(inviteDraftSchema.safeParse({ ...draft, name: ' ' }).success).toBe(false)
    expect(inviteDraftSchema.safeParse({ ...draft, people: [] }).success).toBe(false)
  })

  it('takes only the listed dietary needs and RSVPs', () => {
    expect(inviteDraftSchema.safeParse({ ...draft, dietary: ['keto'] }).success).toBe(false)
    expect(
      inviteDraftSchema.safeParse({ ...draft, people: [{ ...person, dinnerRsvp: 'unsure' }] })
        .success,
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
    expect(isSeatable(guest('a', 'i', 0, { dinnerRsvp: 'maybe' }))).toBe(true)
    expect(isSeatable(guest('a', 'i', 0, { dinnerRsvp: 'no' }))).toBe(false)
    expect(isSeatable(guest('a', 'i', 0, { churchRsvp: 'no' }))).toBe(true)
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

  it('filters by an answer to the picked event', () => {
    const group = [
      guest('a', 'i', 0, { churchRsvp: 'yes', dinnerRsvp: 'no' }),
      guest('b', 'i', 1, { attendsDinner: false, churchRsvp: 'maybe' }),
    ]
    expect(matchesFilter(group, 'church', 'maybe')).toBe(true)
    expect(matchesFilter(group, 'dinner', 'no')).toBe(true)
    expect(matchesFilter(group, 'dinner', 'maybe')).toBe(false)
    // Someone not invited to dinner never counts for a dinner answer.
    expect(matchesFilter(group, 'dinner', 'waiting')).toBe(false)
    expect(matchesFilter(group, 'all', 'yes')).toBe(true)
  })

  it('reads and writes the answer to each event', () => {
    const seated = guest('a', 'i', 0, { tableId: 't1', seatedAt: new Date() })
    expect(isInvitedTo(seated, 'church')).toBe(true)
    expect(isInvitedTo({ attendsChurch: true, attendsDinner: false }, 'dinner')).toBe(false)
    const maybe = withAnswer(seated, 'church', 'maybe', '2027-06-01')
    expect(answerFor(maybe, 'church')).toEqual({ rsvp: 'maybe', checkBackOn: '2027-06-01' })
    expect(answerFor(maybe, 'dinner')).toEqual({ rsvp: 'waiting', checkBackOn: null })
    expect(maybe.tableId).toBe('t1')
    // A month is kept only for a maybe; a dinner No gives up the seat.
    expect(withAnswer(seated, 'dinner', 'yes', '2027-06-01').dinnerCheckBackOn).toBeNull()
    expect(withAnswer(seated, 'dinner', 'no')).toMatchObject({ tableId: null, seatedAt: null })
    expect(withAnswer(seated, 'church', 'no').tableId).toBe('t1')
  })

  it('sends answers to events they are not invited to back to waiting', () => {
    const answered = guest('a', 'i', 0, {
      churchRsvp: 'yes',
      dinnerRsvp: 'maybe',
      dinnerCheckBackOn: '2027-02-01',
    })
    expect(withInvitedAnswers({ ...answered, attendsDinner: false })).toMatchObject({
      churchRsvp: 'yes',
      dinnerRsvp: 'waiting',
      dinnerCheckBackOn: null,
    })
    expect(withInvitedAnswers({ ...answered, attendsChurch: false }).churchRsvp).toBe('waiting')
    expect(withInvitedAnswers(answered)).toEqual(answered)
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
