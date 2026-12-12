import { describe, expect, it } from 'vitest'
import { createAlignerMocks, EMPTY_ALIGNER_DATA } from '../aligner-mock.constants'
import { alignerReducer, type AlignerData } from './use-aligner-store.hook'

const now = new Date(2026, 11, 12, 14, 0)
const mocks = createAlignerMocks(now)
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000)

describe('alignerReducer', () => {
  it('opens a break and closes the same one on the next toggle', () => {
    const out = alignerReducer(mocks, { type: 'toggleOut', now })
    const open = out.breaks.filter((item) => item.endedAt === null)
    expect(open).toHaveLength(1)

    const back = alignerReducer(out, { type: 'toggleOut', now: later(20) })
    expect(back.breaks.filter((item) => item.endedAt === null)).toHaveLength(0)
    expect(back.breaks.find((item) => item.id === open[0]?.id)?.endedAt).toEqual(later(20))
  })

  it('adds, corrects and removes a past break', () => {
    const times = { startedAt: later(-90), endedAt: later(-60) }
    const added = alignerReducer(mocks, { type: 'saveBreak', id: null, times })
    const entry = added.breaks.at(-1)!
    expect(entry.startedAt).toEqual(times.startedAt)

    const fixed = { startedAt: later(-80), endedAt: later(-60) }
    const edited = alignerReducer(added, { type: 'saveBreak', id: entry.id, times: fixed })
    expect(edited.breaks).toHaveLength(added.breaks.length)
    expect(edited.breaks.find((item) => item.id === entry.id)?.startedAt).toEqual(fixed.startedAt)

    const removed = alignerReducer(edited, { type: 'deleteBreak', id: entry.id })
    expect(removed.breaks.some((item) => item.id === entry.id)).toBe(false)
  })

  it('keeps the photos a check-in already has when only one is retaken', () => {
    const checkin = mocks.checkins[0]!
    const saved = alignerReducer(mocks, {
      type: 'saveCheckin',
      draft: {
        id: checkin.id,
        takenOn: checkin.takenOn,
        note: 'Retake',
        newPhotos: { front: 'blob:x' },
      },
    })
    const result = saved.checkins.find((item) => item.id === checkin.id)!
    expect(result.photos.left).toBe(checkin.photos.left)
    expect(saved.photoUrls[result.photos.front!]).toBe('blob:x')
    expect(result.note).toBe('Retake')
  })

  it('moves to the next tray and clears the extra days', () => {
    const longer = alignerReducer(mocks, { type: 'keepTrayLonger' })
    expect(longer.treatment?.extraDays).toBe(1)
    const next = alignerReducer(longer, { type: 'startNextTray', now })
    expect(next.treatment).toMatchObject({ currentTray: 11, extraDays: 0, trayStartedAt: now })
  })

  it('leaves data without a treatment alone', () => {
    const empty: AlignerData = EMPTY_ALIGNER_DATA
    expect(alignerReducer(empty, { type: 'toggleOut', now })).toBe(empty)
    expect(alignerReducer(empty, { type: 'keepTrayLonger' })).toBe(empty)
  })
})
