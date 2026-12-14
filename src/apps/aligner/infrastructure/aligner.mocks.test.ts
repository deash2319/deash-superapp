import { describe, expect, it } from 'vitest'
import { PHOTO_ANGLES } from '../domain/aligner.constants'
import { findOpenBreak } from '../domain/aligner-out-break.entity'
import {
  createAlignerMocks,
  createSharedAlignerMocks,
  MOCK_SHARED_WEARER_ID,
  MOCK_SHARED_WEARER_NAME,
  MOCK_WEARER_ID,
} from './aligner.mocks'

const now = new Date(2026, 11, 12, 14, 0)

describe('aligner sample data', () => {
  it('is nine weeks into a 23-tray treatment, on tray 10', () => {
    const { treatment } = createAlignerMocks(now)
    expect(treatment).toMatchObject({ wearerId: MOCK_WEARER_ID, currentTray: 10, totalTrays: 23 })
  })

  it('has a tray history from tray 1 at the start to the tray in use', () => {
    const { treatment, trayChanges } = createAlignerMocks(now)
    expect(trayChanges.map((change) => change.tray)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(trayChanges[0]?.startedAt).toEqual(treatment.startedAt)
    expect(trayChanges.at(-1)?.startedAt).toEqual(treatment.trayStartedAt)
    const times = trayChanges.map((change) => change.startedAt.getTime())
    expect(times).toEqual(times.toSorted((a, b) => a - b))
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

describe('shared aligner sample data', () => {
  it("is the same sample, as another household member's treatment", () => {
    const { wearerName, overview } = createSharedAlignerMocks(now)
    expect(wearerName).toBe(MOCK_SHARED_WEARER_NAME)
    expect(overview.treatment.wearerId).toBe(MOCK_SHARED_WEARER_ID)
    expect(overview.treatment.wearerId).not.toBe(MOCK_WEARER_ID)
    expect(overview.breaks).toHaveLength(createAlignerMocks(now).breaks.length)
  })

  it('gives its rows their own ids, all pointing at its own treatment', () => {
    const own = createAlignerMocks(now)
    const { overview } = createSharedAlignerMocks(now)
    expect(overview.treatment.id).not.toBe(own.treatment.id)
    const rows = [...overview.breaks, ...overview.trayChanges, ...overview.checkins]
    expect(rows.every((row) => row.treatmentId === overview.treatment.id)).toBe(true)
    const ownIds = new Set(
      [...own.breaks, ...own.trayChanges, ...own.checkins].map((row) => row.id),
    )
    expect(rows.some((row) => ownIds.has(row.id))).toBe(false)
  })
})
