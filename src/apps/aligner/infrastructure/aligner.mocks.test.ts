import { describe, expect, it } from 'vitest'
import { PHOTO_ANGLES } from '../domain/aligner.constants'
import { findOpenBreak } from '../domain/aligner-out-break.entity'
import { createAlignerMocks, MOCK_WEARER_ID } from './aligner.mocks'

const now = new Date(2026, 11, 12, 14, 0)

describe('aligner sample data', () => {
  it('is nine weeks into a 23-tray treatment, on tray 10', () => {
    const { treatment } = createAlignerMocks(now)
    expect(treatment).toMatchObject({ wearerId: MOCK_WEARER_ID, currentTray: 10, totalTrays: 23 })
  })

  it('opens with the aligners in: every break has ended, none in the future', () => {
    const { breaks } = createAlignerMocks(now)
    expect(breaks.length).toBeGreaterThan(0)
    expect(findOpenBreak(breaks)).toBeUndefined()
    expect(breaks.every((outBreak) => outBreak.endedAt !== null && outBreak.endedAt <= now)).toBe(
      true,
    )
  })

  it('leaves out the meals still to come today', () => {
    const early = new Date(2026, 11, 12, 6, 0)
    const { breaks } = createAlignerMocks(early)
    expect(breaks.some((outBreak) => outBreak.startedAt > early)).toBe(false)
  })

  it('gives every break its own id', () => {
    const { breaks } = createAlignerMocks(now)
    expect(new Set(breaks.map((outBreak) => outBreak.id)).size).toBe(breaks.length)
  })

  it('has seven weekly check-ins, newest first, with week 4 missing', () => {
    const { checkins } = createAlignerMocks(now)
    expect(checkins.map((checkin) => checkin.id)).toEqual(
      [8, 7, 6, 5, 3, 2, 1].map((week) => `mock-checkin-${week}`),
    )
  })

  it('shows a missing angle on week 2 and a note on week 5', () => {
    const { checkins } = createAlignerMocks(now)
    expect(checkins.find((checkin) => checkin.id === 'mock-checkin-2')?.photos.left).toBeNull()
    expect(checkins.find((checkin) => checkin.id === 'mock-checkin-5')?.note).toBeTruthy()
  })

  it('has a picture for every photo a check-in points to', () => {
    const { checkins, photoUrls } = createAlignerMocks(now)
    const paths = checkins.flatMap((checkin) =>
      PHOTO_ANGLES.map((angle) => checkin.photos[angle]).filter((path) => path !== null),
    )
    expect(paths.every((path) => photoUrls[path]?.startsWith('data:image/svg+xml'))).toBe(true)
  })
})
