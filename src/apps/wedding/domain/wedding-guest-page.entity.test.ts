import { describe, expect, it } from 'vitest'
import { guestPageSchema, isNewSince, normaliseCode, sectionOf } from './wedding-guest-page.entity'

const raw = {
  me: {
    id: 'g1',
    name: 'Ben',
    greeting: 'Hi Ben!',
    howWeKnow: null,
    lastVisitAt: null,
    lastAnswers: [],
  },
  group: [
    {
      id: 'g1',
      name: 'Ben',
      attendsChurch: true,
      attendsDinner: false,
      rsvp: 'waiting',
      checkBackOn: null,
      answeredAt: null,
      answeredByName: null,
    },
  ],
  songs: [],
  sections: [{ key: 'dietary', status: 'coming_soon', title: null, body: null, liveFrom: null }],
  story: [],
  wedding: { date: '2027-11-27', replyBy: '2027-03-31', today: '2026-12-20' },
}

describe('guestPageSchema', () => {
  it('reads the page the database sends', () => {
    const page = guestPageSchema.parse(raw)
    expect(page.group[0]?.attendsDinner).toBe(false)
    expect(sectionOf(page, 'dietary')?.status).toBe('coming_soon')
    expect(sectionOf(page, 'wishes')).toBeNull()
  })
})

describe('isNewSince', () => {
  const section = {
    key: 'location' as const,
    status: 'live' as const,
    title: null,
    body: null,
    liveFrom: '2027-02-01T00:00:00Z',
  }
  it('is true when liveFrom is after the last visit', () => {
    expect(isNewSince(section, new Date('2027-01-10T00:00:00Z'))).toBe(true)
    expect(isNewSince(section, new Date('2027-03-01T00:00:00Z'))).toBe(false)
  })
  it('is false on a first visit, and for a section not live', () => {
    expect(isNewSince(section, null)).toBe(false)
    expect(
      isNewSince({ ...section, status: 'coming_soon' }, new Date('2027-01-10T00:00:00Z')),
    ).toBe(false)
  })
})

describe('normaliseCode', () => {
  it('trims and lowercases', () => {
    expect(normaliseCode('  Tan1234 ')).toBe('tan1234')
  })
})
