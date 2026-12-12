import { describe, expect, it } from 'vitest'
import { createMemoryPhotoCheckinRepository } from './aligner-photo-checkin.memory-repository'

const checkin = (id: string, treatmentId = 't1') => ({
  id,
  treatmentId,
  takenOn: '2026-12-12',
  note: null,
  photos: { left: 'l.jpg', front: 'f.jpg', right: null },
})

describe('memory photo check-in repository', () => {
  it('lists only the check-ins of the treatment asked for', async () => {
    const checkins = createMemoryPhotoCheckinRepository([checkin('c1'), checkin('c2', 't2')])
    expect(await checkins.listForTreatment('t1')).toEqual([checkin('c1')])
  })

  it('finds a check-in by id, or null when it is not there', async () => {
    const checkins = createMemoryPhotoCheckinRepository([checkin('c1')])
    expect(await checkins.findById('c1')).toEqual(checkin('c1'))
    expect(await checkins.findById('missing')).toBeNull()
  })

  it('adds a new check-in and replaces one with the same id', async () => {
    const checkins = createMemoryPhotoCheckinRepository([checkin('c1')])
    const noted = { ...checkin('c1'), note: 'New attachments' }
    await checkins.save(noted)
    await checkins.save(checkin('c2'))
    expect(await checkins.listForTreatment('t1')).toEqual([noted, checkin('c2')])
  })

  it('soft deletes: the check-in disappears from reads but is kept', async () => {
    const checkins = createMemoryPhotoCheckinRepository([checkin('c1')])
    await checkins.softDelete('c1')
    expect(await checkins.findById('c1')).toBeNull()
    expect(await checkins.listForTreatment('t1')).toEqual([])
  })

  it('ignores a delete for a check-in that is not there', async () => {
    const checkins = createMemoryPhotoCheckinRepository()
    await expect(checkins.softDelete('missing')).resolves.toBeUndefined()
  })
})
