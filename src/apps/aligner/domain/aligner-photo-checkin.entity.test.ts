import { describe, expect, it } from 'vitest'
import {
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
