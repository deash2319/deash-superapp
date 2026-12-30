import { describe, expect, it } from 'vitest'
import { changedParts, eventSnapshotSchema, isSameDraft } from './calendar-edit.entity'
import type { EventDraft } from './calendar-event.entity'

const dinner: EventDraft = {
  title: 'dinner',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 14, 19),
  endsAt: new Date(2026, 7, 14, 21),
  recurrence: null,
  recursUntil: null,
  location: null,
  notes: null,
  link: null,
}

describe('changedParts', () => {
  it('finds nothing between two copies, whichever Date objects they hold', () => {
    const copy = {
      ...dinner,
      startsAt: new Date(dinner.startsAt),
      endsAt: new Date(2026, 7, 14, 21),
    }
    expect(changedParts(dinner, copy)).toEqual([])
    expect(isSameDraft(dinner, copy)).toBe(true)
  })

  it.each([
    ['title', { title: 'late dinner' }],
    ['who', { badgeId: 'b2' }],
    ['when', { startsAt: new Date(2026, 7, 14, 18) }],
    ['when', { endsAt: null }],
    ['when', { isAllDay: true }],
    ['when', { dayPeriod: 'pm' }],
    ['repeats', { recurrence: 'weekly' }],
    ['repeats', { recursUntil: new Date(2026, 11, 31) }],
    ['location', { location: 'Burnt Ends' }],
    ['notes', { notes: 'bring wine' }],
    ['link', { link: 'https://example.com' }],
  ] as const)('names the part a person would call %s', (part, change) => {
    expect(changedParts(dinner, { ...dinner, ...change })).toEqual([part])
    expect(isSameDraft(dinner, { ...dinner, ...change })).toBe(false)
  })

  it('lists each part once, in the order the sheet shows them', () => {
    const moved = {
      ...dinner,
      notes: 'bring wine',
      title: 'late dinner',
      startsAt: new Date(2026, 7, 14, 20),
      endsAt: new Date(2026, 7, 14, 22),
    }
    expect(changedParts(dinner, moved)).toEqual(['title', 'when', 'notes'])
  })

  // The imported events were not trimmed; a save is. That is not someone's change.
  it('does not count spaces round a text, or empty against nothing', () => {
    expect(changedParts({ ...dinner, title: 'dinner ', notes: '' }, dinner)).toEqual([])
  })
})

describe('eventSnapshotSchema', () => {
  it('takes any event that was ever stored, even one today’s rules would refuse', () => {
    const old = { ...dinner, title: '', link: 'example.com' }
    expect(eventSnapshotSchema.parse(old)).toEqual(old)
  })

  it('refuses something that is not an event', () => {
    expect(eventSnapshotSchema.safeParse({ title: 'dinner' }).success).toBe(false)
  })
})
