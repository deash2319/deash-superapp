import { describe, expect, it } from 'vitest'
import { BATCH_PHOTOS_MAX, photoBatchDay } from './macros-photo-batch.entity'

const now = new Date(2026, 11, 22, 19, 30)
const base = { openedFor: '2026-12-22', today: '2026-12-22', oldest: '2026-12-09', now }

describe('photoBatchDay', () => {
  it('logs a photo on the day and at the time it was taken', () => {
    const takenAt = new Date(2026, 11, 21, 12, 40)
    expect(photoBatchDay({ ...base, takenAt })).toEqual({ eatenOn: '2026-12-21', eatenAt: takenAt })
  })

  it('logs a photo with no date on the day opened, now when that is today', () => {
    expect(photoBatchDay({ ...base, takenAt: null })).toEqual({
      eatenOn: '2026-12-22',
      eatenAt: now,
    })
  })

  it('logs on an earlier day opened at midday when the photo has no usable date', () => {
    const tooOld = new Date(2026, 10, 1, 9)
    expect(photoBatchDay({ ...base, openedFor: '2026-12-20', takenAt: tooOld })).toEqual({
      eatenOn: '2026-12-20',
      eatenAt: new Date(2026, 11, 20, 12),
    })
  })

  it('never logs a photo dated in the future on that day', () => {
    const later = new Date(2026, 11, 25, 9)
    expect(photoBatchDay({ ...base, takenAt: later }).eatenOn).toBe('2026-12-22')
  })

  it('keeps batches small for the free AI tier', () => {
    expect(BATCH_PHOTOS_MAX).toBe(10)
  })
})
