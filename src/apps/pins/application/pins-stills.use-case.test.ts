import { describe, expect, it } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import type { Still } from '../domain/pins-still.entity'
import { buildPlace } from '../domain/pins.builders'
import {
  createMemoryPlaceRepository,
  createMemoryRowRepository,
} from './pins-row.memory-repository'
import {
  addOwnPhoto,
  addStill,
  chooseCover,
  getStills,
  keepUpload,
  openUploads,
  photoSchema,
} from './pins-stills.use-case'

const place = buildPlace()
const PHOTO = { mimeType: 'image/jpeg' as const, base64: `/9j/${'A'.repeat(396)}` }

const build = () => {
  let ids = 0
  return {
    places: createMemoryPlaceRepository([place]),
    stills: createMemoryRowRepository<Still>(),
    media: createMemoryPhotoBucket(),
    newId: () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`,
    now: () => new Date('2027-01-02T10:00:00Z'),
  }
}

describe('addStill', () => {
  it('keeps a still, and replaces it when the same one is sent again', async () => {
    const deps = build()
    const first = await addStill(deps)({ placeId: place.id, position: 1, photo: PHOTO })
    const again = await addStill(deps)({ placeId: place.id, position: 1, photo: PHOTO })
    expect(first).toMatchObject({ ok: true, value: { placeId: place.id, position: 1 } })
    expect(await deps.stills.list()).toHaveLength(1)
    if (first.ok && again.ok) {
      expect(again.value.id).toBe(first.value.id)
      expect(again.value.path).not.toBe(first.value.path)
      expect(again.value.path).toMatch(/^2027\//)
    }
  })

  it('refuses what is not a JPEG, a sixth still, and a place that is not there', async () => {
    const add = addStill(build())
    const png = { ...PHOTO, base64: 'iVBO'.repeat(100) }
    expect(photoSchema.safeParse(png).success).toBe(false)
    const refused = { ok: false, error: 'invalid-input' }
    expect(await add({ placeId: place.id, position: 1, photo: png })).toEqual(refused)
    expect(await add({ placeId: place.id, position: 6, photo: PHOTO })).toEqual(refused)
    const nowhere = '00000000-0000-4000-8000-00000000ffff'
    expect(await add({ placeId: nowhere, position: 1, photo: PHOTO })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

it('makes our own photo the cover', async () => {
  const deps = build()
  const added = await addOwnPhoto(deps)({ placeId: place.id, photo: PHOTO })
  expect(added).toMatchObject({ ok: true, value: { still: { position: 6 } } })
  if (added.ok) expect(added.value.place.coverStillId).toBe(added.value.still.id)
  expect(await addOwnPhoto(deps)({ placeId: 'x', photo: PHOTO })).toMatchObject({ ok: false })
})

it('chooses a cover among the place’s own stills only', async () => {
  const deps = build()
  const still = await addStill(deps)({ placeId: place.id, position: 2, photo: PHOTO })
  if (!still.ok) throw new Error('not added')
  const choose = chooseCover(deps)
  expect(await choose({ placeId: place.id, stillId: still.value.id })).toMatchObject({
    ok: true,
    value: { coverStillId: still.value.id },
  })
  const other = '00000000-0000-4000-8000-0000000000aa'
  await deps.stills.save({ ...still.value, id: other, placeId: 'elsewhere' })
  expect(await choose({ placeId: place.id, stillId: other })).toMatchObject({ error: 'not-found' })
})

it('lists a place’s stills in order, with an address each', async () => {
  const deps = build()
  await addStill(deps)({ placeId: place.id, position: 2, photo: PHOTO })
  await addStill(deps)({ placeId: place.id, position: 1, photo: PHOTO })
  const shown = await getStills(deps)(place.id)
  expect(shown.map(({ position }) => position)).toEqual([1, 2])
  expect(shown[0]?.src).toMatch(/^data:image\/jpeg/)
  expect(await getStills(deps)('none')).toEqual([])
})

it('opens five addresses and keeps only what arrived', async () => {
  const arrived = new Set<string>()
  const uploads = {
    open: async (path: string) => ({ path, uploadUrl: `https://up/${path}` }),
    has: async (path: string) => arrived.has(path),
  }
  const deps = { ...build(), uploads }
  const slots = await openUploads(deps)()
  expect(new Set(slots.map(({ path }) => path)).size).toBe(5)
  const input = { placeId: place.id, position: 1, path: slots[0]?.path ?? '' }
  expect(await keepUpload(deps)(input)).toEqual({ ok: false, error: 'not-uploaded' })
  arrived.add(input.path)
  expect(await keepUpload(deps)(input)).toMatchObject({ ok: true, value: { path: input.path } })
  await keepUpload(deps)(input)
  expect(await deps.stills.list()).toHaveLength(1)
  expect(await keepUpload(deps)({ ...input, path: '../other/x.jpg' })).toMatchObject({
    error: 'invalid-input',
  })
})
