import { describe, expect, it, vi } from 'vitest'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { ComparisonReading } from '../domain/aligner-photo-comparison.entity'
import { createMemoryPhotoCheckinRepository } from './aligner-photo-checkin.memory-repository'
import { createMemoryPhotoComparisonRepository } from './aligner-photo-comparison.memory-repository'
import { createMemoryPhotoRepository } from './aligner-photo.memory-repository'
import { compareCheckins, getComparison } from './aligner-compare-checkins.use-case'
import type { PhotoComparer } from './aligner.ports'

const checkin = (
  id: string,
  takenOn: string,
  photos: Partial<PhotoCheckin['photos']> = {},
  treatmentId = 't1',
): PhotoCheckin => ({
  id,
  treatmentId,
  takenOn,
  note: null,
  photos: { left: `${id}/l`, front: `${id}/f`, right: `${id}/r`, ...photos },
})

const reading: ComparisonReading = {
  summary: 'The front teeth look straighter.',
  overall: 'more-aligned',
  alignment: [],
  angles: [{ angle: 'front', clarity: 'clear', changes: ['Gap closed'] }],
  photoNotes: [],
}

const seedPhotos = (ids: string[]) =>
  Object.fromEntries(
    ids.flatMap((id) =>
      ['l', 'f', 'r'].map((side) => [`${id}/${side}`, `data:image/jpeg;base64,${id}${side}`]),
    ),
  )

const setup = (
  seed: PhotoCheckin[] = [checkin('late', '2026-12-14'), checkin('early', '2026-12-08')],
  comparer: PhotoComparer = vi.fn(async () => ({ ok: true, value: reading }) as const),
) => {
  const deps = {
    checkins: createMemoryPhotoCheckinRepository(seed),
    photos: createMemoryPhotoRepository({
      seed: seedPhotos(seed.map((c) => c.id)),
      toUrl: () => '',
    }),
    comparisons: createMemoryPhotoComparisonRepository(),
    comparer,
    newId: vi.fn().mockReturnValueOnce('p1').mockReturnValueOnce('p2'),
    now: () => new Date('2026-12-14T12:00:00Z'),
  }
  return { ...deps, compare: compareCheckins(deps), get: getComparison(deps) }
}

describe('compareCheckins', () => {
  it('sends both weeks, earlier first, labelled by angle, and saves the reading', async () => {
    const { compare, comparer, comparisons } = setup()
    const result = await compare({ firstId: 'late', secondId: 'early', fresh: false })
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'p1',
        treatmentId: 't1',
        earlierCheckinId: 'early',
        laterCheckinId: 'late',
        reading,
        createdAt: new Date('2026-12-14T12:00:00Z'),
      },
    })
    const pair = vi.mocked(comparer).mock.calls[0]?.[0]
    expect(pair?.earlier.takenOn).toBe('2026-12-08')
    expect(pair?.later.photos).toEqual([
      { angle: 'left', mimeType: 'image/jpeg', base64: 'latel' },
      { angle: 'front', mimeType: 'image/jpeg', base64: 'latef' },
      { angle: 'right', mimeType: 'image/jpeg', base64: 'later' },
    ])
    expect(await comparisons.findForPair('early', 'late')).toEqual(result.ok && result.value)
  })

  it('gives back the saved comparison without asking again', async () => {
    const { compare, comparer } = setup()
    await compare({ firstId: 'early', secondId: 'late', fresh: false })
    const again = await compare({ firstId: 'late', secondId: 'early', fresh: false })
    expect(again.ok && again.value.id).toBe('p1')
    expect(comparer).toHaveBeenCalledTimes(1)
  })

  it('replaces the saved comparison when run again', async () => {
    const { compare, comparer, comparisons } = setup()
    await compare({ firstId: 'early', secondId: 'late', fresh: false })
    const again = await compare({ firstId: 'early', secondId: 'late', fresh: true })
    expect(again.ok && again.value.id).toBe('p2')
    expect(comparer).toHaveBeenCalledTimes(2)
    expect((await comparisons.findForPair('early', 'late'))?.id).toBe('p2')
  })

  it('keeps the saved comparison when running again fails', async () => {
    const comparer = vi
      .fn<PhotoComparer>()
      .mockResolvedValueOnce({ ok: true, value: reading })
      .mockResolvedValueOnce({ ok: false, error: 'ai-busy' })
    const { compare, comparisons } = setup(undefined, comparer)
    await compare({ firstId: 'early', secondId: 'late', fresh: false })
    expect(await compare({ firstId: 'early', secondId: 'late', fresh: true })).toEqual({
      ok: false,
      error: 'ai-busy',
    })
    expect((await comparisons.findForPair('early', 'late'))?.id).toBe('p1')
  })

  it('sends only the angles photographed in both weeks', async () => {
    const { compare, comparer } = setup([
      checkin('early', '2026-12-08', { left: null }),
      checkin('late', '2026-12-14'),
    ])
    await compare({ firstId: 'early', secondId: 'late', fresh: false })
    const pair = vi.mocked(comparer).mock.calls[0]?.[0]
    expect(pair?.later.photos.map((photo) => photo.angle)).toEqual(['front', 'right'])
  })

  it('refuses two weeks with no angle in common', async () => {
    const { compare, comparer } = setup([
      checkin('early', '2026-12-08', { front: null, right: null }),
      checkin('late', '2026-12-14', { left: null }),
    ])
    expect(await compare({ firstId: 'early', secondId: 'late', fresh: false })).toEqual({
      ok: false,
      error: 'no-matching-photos',
    })
    expect(comparer).not.toHaveBeenCalled()
  })

  it('leaves out a photo file that cannot be read', async () => {
    const seed = [checkin('early', '2026-12-08', { left: 'gone' }), checkin('late', '2026-12-14')]
    const { compare, comparer } = setup(seed)
    await compare({ firstId: 'early', secondId: 'late', fresh: false })
    const pair = vi.mocked(comparer).mock.calls[0]?.[0]
    expect(pair?.later.photos.map((photo) => photo.angle)).toEqual(['front', 'right'])
  })

  it('passes on what the AI said went wrong and saves nothing', async () => {
    const { compare, comparisons } = setup(undefined, async () => ({
      ok: false,
      error: 'ai-unavailable',
    }))
    expect(await compare({ firstId: 'early', secondId: 'late', fresh: false })).toEqual({
      ok: false,
      error: 'ai-unavailable',
    })
    expect(await comparisons.findForPair('early', 'late')).toBeNull()
  })

  it('refuses the same week twice, a missing week, or two treatments', async () => {
    const { compare } = setup([
      checkin('early', '2026-12-08'),
      checkin('other', '2026-12-14', {}, 't2'),
    ])
    expect(await compare({ firstId: 'early', secondId: 'early', fresh: false })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await compare({ firstId: 'early', secondId: 'missing', fresh: false })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await compare({ firstId: 'early', secondId: 'other', fresh: false })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('getComparison', () => {
  it('gives null before a comparison is made, then the saved one', async () => {
    const { compare, get } = setup()
    expect(await get({ firstId: 'early', secondId: 'late' })).toEqual({ ok: true, value: null })
    await compare({ firstId: 'early', secondId: 'late', fresh: false })
    const saved = await get({ firstId: 'late', secondId: 'early' })
    expect(saved.ok && saved.value?.id).toBe('p1')
  })

  it('refuses a week that is not there', async () => {
    const { get } = setup()
    expect(await get({ firstId: 'early', secondId: 'missing' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
