import { describe, expect, it } from 'vitest'
import {
  albumDayToOffer,
  fromTakenOn,
  hasAnyPhoto,
  photoNoteSchema,
  photoPathsOf,
  takenOnSchema,
  toTakenOn,
} from './aligner-photo-checkin.entity'

describe('photo check-ins', () => {
  it('needs at least one photo', () => {
    expect(hasAnyPhoto({ left: null, front: 'a.jpg', right: null })).toBe(true)
    expect(hasAnyPhoto({ left: null, front: null, right: null })).toBe(false)
  })

  it('stores an empty note as no note and caps its length', () => {
    expect(photoNoteSchema.parse('   ')).toBeNull()
    expect(photoNoteSchema.parse(' Tray 9 ')).toBe('Tray 9')
    expect(photoNoteSchema.safeParse('x'.repeat(201)).success).toBe(false)
  })

  it('round-trips the day the photos were taken, in local time', () => {
    const date = new Date(2026, 0, 5, 23, 30)

    expect(toTakenOn(date)).toBe('2026-01-05')
    expect(fromTakenOn('2026-01-05')).toEqual(new Date(2026, 0, 5))
    expect(takenOnSchema.safeParse('2026-1-5').success).toBe(false)
  })
  it("lists the check-ins' saved photo paths in order, skipping missing angles", () => {
    const checkin = (
      id: string,
      photos: { left: string | null; front: string | null; right: string | null },
    ) => ({
      id,
      treatmentId: 't1',
      takenOn: '2026-12-01',
      note: null,
      photos,
    })
    expect(
      photoPathsOf([
        checkin('c2', { left: 'b-left.jpg', front: null, right: 'b-right.jpg' }),
        checkin('c1', { left: null, front: 'a-front.jpg', right: null }),
      ]),
    ).toEqual(['b-left.jpg', 'b-right.jpg', 'a-front.jpg'])
    expect(photoPathsOf([])).toEqual([])
  })
})

describe('albumDayToOffer', () => {
  const startedAt = new Date(2026, 9, 1, 9)
  const offer = (takenAt: Date | null, takenOn = '2026-12-21') =>
    albumDayToOffer({ takenAt, takenOn, startedAt })

  it('offers the earlier day an album photo was taken', () => {
    expect(offer(new Date(2026, 11, 14, 20, 5))).toBe('2026-12-14')
  })

  it('offers nothing when the photo does not say when it was taken', () => {
    expect(offer(null)).toBeNull()
  })

  it('offers nothing for a photo taken that same day', () => {
    expect(offer(new Date(2026, 11, 21, 8))).toBeNull()
  })

  it('offers nothing for a photo dated after the check-in day', () => {
    expect(offer(new Date(2026, 11, 22, 8))).toBeNull()
  })

  it('offers nothing for a photo from before the treatment started', () => {
    expect(offer(new Date(2026, 8, 30, 12))).toBeNull()
  })

  it('offers the day the treatment started', () => {
    expect(offer(new Date(2026, 9, 1, 7))).toBe('2026-10-01')
  })
})
