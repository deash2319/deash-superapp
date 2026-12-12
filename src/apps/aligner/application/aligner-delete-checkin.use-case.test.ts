import { describe, expect, it } from 'vitest'
import { createMemoryPhotoCheckinRepository } from './aligner-photo-checkin.memory-repository'
import { deleteCheckin } from './aligner-delete-checkin.use-case'

const checkin = {
  id: 'c1',
  treatmentId: 't1',
  takenOn: '2026-12-12',
  note: null,
  photos: { left: 'a.jpg', front: null, right: null },
}

describe('deleteCheckin', () => {
  it('hides the check-in from later reads', async () => {
    const checkins = createMemoryPhotoCheckinRepository([checkin])
    expect(await deleteCheckin({ checkins })('c1')).toEqual({ ok: true, value: undefined })
    expect(await checkins.listForTreatment('t1')).toEqual([])
  })

  it('refuses a check-in that is not there', async () => {
    const checkins = createMemoryPhotoCheckinRepository()
    expect(await deleteCheckin({ checkins })('c1')).toEqual({ ok: false, error: 'not-found' })
  })
})
