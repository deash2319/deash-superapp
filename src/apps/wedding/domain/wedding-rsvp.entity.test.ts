import { describe, expect, it } from 'vitest'
import { canAnswer, checkBackMonths, checkBackNote, formatMonth } from './wedding-rsvp.entity'

const both = { attendsChurch: true, attendsDinner: true }

describe('canAnswer', () => {
  it('is true before and on the reply-by date', () => {
    expect(canAnswer(both, '2027-03-31', '2027-03-31')).toBe(true)
    expect(canAnswer(both, '2027-01-01', null)).toBe(true)
  })
  it('is false after the reply-by date', () => {
    expect(canAnswer(both, '2027-04-01', '2027-03-31')).toBe(false)
  })
  it('is false for an event they are not invited to', () => {
    expect(canAnswer({ attendsChurch: false, attendsDinner: false }, '2027-01-01', null)).toBe(
      false,
    )
    expect(canAnswer({ attendsChurch: true, attendsDinner: false }, '2027-01-01', null)).toBe(true)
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
