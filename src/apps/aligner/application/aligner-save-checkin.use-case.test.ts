import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryPhotoCheckinRepository } from './aligner-photo-checkin.memory-repository'
import { createMemoryPhotoRepository } from './aligner-photo.memory-repository'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { saveCheckin, type CheckinDraft } from './aligner-save-checkin.use-case'

const treatment: Treatment = {
  id: 't1',
  wearerId: 'w1',
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const photo = new Blob(['photo'])
const draft: CheckinDraft = {
  id: null,
  takenOn: '2026-12-12',
  note: '',
  newPhotos: { front: photo },
}

const setup = (seed: Treatment[] = [treatment]) => {
  let count = 0
  const checkins = createMemoryPhotoCheckinRepository()
  const photos = createMemoryPhotoRepository({ toUrl: () => 'blob:picked' })
  const run = saveCheckin({
    treatments: createMemoryTreatmentRepository(seed),
    checkins,
    photos,
    newId: () => `id${(count += 1)}`,
  })
  return { checkins, photos, run }
}

describe('saveCheckin', () => {
  it('uploads the picked photos and saves the check-in', async () => {
    const { checkins, photos, run } = setup()
    const result = await run(draft)
    const path = 't1/id1/front-id2.jpg'
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'id1',
        treatmentId: 't1',
        takenOn: '2026-12-12',
        note: null,
        photos: { left: null, front: path, right: null },
      },
    })
    expect(await photos.urlsFor([path])).toEqual({ [path]: 'blob:picked' })
    expect(await checkins.findById('id1')).toEqual(result.ok && result.value)
  })

  it('keeps the photos and day that were not changed', async () => {
    const { run } = setup()
    await run(draft)
    const result = await run({
      id: 'id1',
      takenOn: '2026-12-20',
      note: 'New attachments',
      newPhotos: { left: photo },
    })
    expect(result.ok && result.value).toMatchObject({
      takenOn: '2026-12-12',
      note: 'New attachments',
      photos: { left: 't1/id1/left-id3.jpg', front: 't1/id1/front-id2.jpg', right: null },
    })
  })

  it('needs at least one photo', async () => {
    expect(await setup().run({ ...draft, newPhotos: {} })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a note over the limit', async () => {
    expect(await setup().run({ ...draft, note: 'x'.repeat(201) })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a check-in that is not there', async () => {
    expect(await setup().run({ ...draft, id: 'gone' })).toEqual({ ok: false, error: 'not-found' })
  })

  it('needs a treatment', async () => {
    expect(await setup([]).run(draft)).toEqual({ ok: false, error: 'no-treatment' })
  })
})
