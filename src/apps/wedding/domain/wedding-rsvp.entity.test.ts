import { describe, expect, it } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest } from './wedding-invite.entity'
import {
  canAnswer,
  checkBackMonths,
  checkBackNote,
  dinnerCheckBackMonths,
  formatMonth,
  overdueForDinner,
  replyByFor,
  waitlistReplyBy,
} from './wedding-rsvp.entity'

const guest = (id: string, overrides: Partial<Guest> = {}): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId: 'i',
  name: id,
  position: 0,
  ...overrides,
})

describe('canAnswer', () => {
  it('is true before and on the reply-by date', () => {
    expect(canAnswer(true, '2027-03-31', '2027-03-31')).toBe(true)
    expect(canAnswer(true, '2027-01-01', null)).toBe(true)
  })
  it('is false after the reply-by date', () => {
    expect(canAnswer(true, '2027-04-01', '2027-03-31')).toBe(false)
  })
  it('is false for an event they are not invited to', () => {
    expect(canAnswer(false, '2027-01-01', null)).toBe(false)
  })
})

describe('replyByFor', () => {
  it('uses their own date over the shared one', () => {
    expect(replyByFor({ replyBy: '2027-05-01' }, '2027-03-31')).toBe('2027-05-01')
    expect(replyByFor({ replyBy: null }, '2027-03-31')).toBe('2027-03-31')
    expect(replyByFor({ replyBy: null }, null)).toBeNull()
  })
})

describe('dinnerCheckBackMonths', () => {
  it('stops at the reply-by date, or lists every month with none', () => {
    expect(dinnerCheckBackMonths('2026-12-20', 6, '2027-03-15')).toEqual([
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
    ])
    expect(dinnerCheckBackMonths('2026-12-20', 3, null)).toHaveLength(3)
    expect(dinnerCheckBackMonths('2026-12-20', 3, '2026-12-31')).toEqual([])
  })
})

describe('overdueForDinner', () => {
  it('overdue lists maybes and no-replies, using a personal date over the shared one', () => {
    const guests = [
      guest('maybe', { dinnerRsvp: 'maybe' }),
      guest('silent'),
      guest('yes', { dinnerRsvp: 'yes' }),
      guest('no', { dinnerRsvp: 'no' }),
      guest('later', { replyBy: '2027-04-14' }),
      guest('waitlist', { attendsDinner: false, dinnerUndecided: true }),
      guest('church', { attendsDinner: false }),
    ]
    expect(overdueForDinner(guests, '2027-04-01', '2027-03-31').map((g) => g.id)).toEqual([
      'maybe',
      'silent',
    ])
    expect(overdueForDinner(guests, '2027-04-15', '2027-03-31').map((g) => g.id)).toEqual([
      'maybe',
      'silent',
      'later',
    ])
    expect(overdueForDinner(guests, '2027-03-31', '2027-03-31')).toEqual([])
    expect(overdueForDinner(guests, '2027-04-01', null)).toEqual([])
  })
})

describe('waitlistReplyBy', () => {
  it('an invite from the waitlist gives 14 days', () => {
    expect(waitlistReplyBy('in', '2027-03-20', '2027-03-31')).toBe('2027-04-03')
    expect(waitlistReplyBy('in', '2027-01-01', '2027-03-31')).toBe('2027-01-15')
  })
  it('closing the waitlist gives 14 days only when that is later than the shared date', () => {
    expect(waitlistReplyBy('out', '2027-03-20', '2027-03-31')).toBe('2027-04-03')
    expect(waitlistReplyBy('out', '2027-01-01', '2027-03-31')).toBeNull()
    expect(waitlistReplyBy('out', '2027-01-01', null)).toBe('2027-01-15')
  })
})

describe('checkBackNote', () => {
  it('names both dates when the month is after the reply-by date', () => {
    const note = checkBackNote('2027-08-01', '2027-03-31')
    expect(note).toContain('August 2027')
    expect(note).toContain('31 March 2027')
  })
  it('is null for a month before the reply-by date, or with none', () => {
    expect(checkBackNote('2027-02-01', '2027-03-31')).toBeNull()
    expect(checkBackNote('2027-08-01', null)).toBeNull()
  })
})

describe('checkBackMonths', () => {
  it('lists the first of each month from next month', () => {
    expect(checkBackMonths('2026-12-20', 3)).toEqual(['2027-01-01', '2027-02-01', '2027-03-01'])
  })
})

describe('formatMonth', () => {
  it('reads as month and year', () => {
    expect(formatMonth('2027-06-01')).toBe('June 2027')
  })
})
