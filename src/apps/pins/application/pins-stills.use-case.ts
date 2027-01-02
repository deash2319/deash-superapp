import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { Place } from '../domain/pins-place.entity'
import type { ShownStill, Still } from '../domain/pins-still.entity'
import { MAX_STILLS, type PinsError } from '../domain/pins.constants'
import type { PinsRepositories } from './pins-repositories.repository'
import type { Clock, NewId } from './pins.ports'

/** Under the bucket's 500 KB. A still from a reel comes to about 50 KB. */
export const MAX_PHOTO_BASE64_LENGTH = 640_000

/** A JPEG as base64; every JPEG starts with the same bytes, which read `/9j/`. */
export const photoSchema = z.strictObject({
  mimeType: z.literal('image/jpeg'),
  base64: z
    .base64()
    .min(200)
    .max(MAX_PHOTO_BASE64_LENGTH)
    .startsWith('/9j/', { error: 'must be a JPEG' }),
})

/** Where a new photo goes: a file of its own, as a photo is written once. */
export const newPhotoPath = (newId: NewId, now: Clock) =>
  `${now().toISOString().slice(0, 4)}/${newId()}.jpg`

const addStillSchema = z.strictObject({
  placeId: z.uuid(),
  position: z.number().int().min(1).max(MAX_STILLS),
  photo: photoSchema,
})
export type AddStillInput = z.input<typeof addStillSchema>

type StillDeps = Pick<PinsRepositories, 'places' | 'stills' | 'media'> & {
  newId: NewId
  now: Clock
}

/**
 * Keeps a still of a place. Sending the same position again replaces it, so a retry never leaves
 * two. The picture is written first, so a still never points at a file that is not there.
 */
export const addStill =
  ({ places, stills, media, newId, now }: StillDeps) =>
  async (input: AddStillInput): Promise<Result<Still, PinsError>> => {
    const parsed = addStillSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { placeId, position, photo } = parsed.data
    if (!(await places.findById(placeId))) return { ok: false, error: 'not-found' }
    const before = (await stills.list()).find(
      (still) => still.placeId === placeId && still.position === position,
    )
    const path = newPhotoPath(newId, now)
    await media.save(path, photo)
    const still = await stills.save({ id: before?.id ?? newId(), placeId, path, position })
    return { ok: true, value: still }
  }

const ownPhotoSchema = z.strictObject({ placeId: z.uuid(), photo: photoSchema })
export type OwnPhotoInput = z.input<typeof ownPhotoSchema>

/** A photo from our own phone for a place, which becomes its cover. */
export const addOwnPhoto =
  ({ places, stills, media, newId, now }: StillDeps) =>
  async (input: OwnPhotoInput): Promise<Result<{ still: Still; place: Place }, PinsError>> => {
    const parsed = ownPhotoSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { placeId, photo } = parsed.data
    if (!(await places.findById(placeId))) return { ok: false, error: 'not-found' }
    const taken = (await stills.list())
      .filter((still) => still.placeId === placeId)
      .map((still) => still.position)
    const path = newPhotoPath(newId, now)
    await media.save(path, photo)
    const position = Math.min(20, Math.max(MAX_STILLS, ...taken) + 1)
    const still = await stills.save({ id: newId(), placeId, path, position })
    const chosen = await chooseCover({ places, stills })({ placeId, stillId: still.id })
    return chosen.ok ? { ok: true, value: { still, place: chosen.value } } : chosen
  }

const chooseCoverSchema = z.strictObject({ placeId: z.uuid(), stillId: z.uuid() })
export type ChooseCoverInput = z.infer<typeof chooseCoverSchema>

/** Makes one of a place's stills its cover. */
export const chooseCover =
  ({ places, stills }: Pick<StillDeps, 'places' | 'stills'>) =>
  async (input: ChooseCoverInput): Promise<Result<Place, PinsError>> => {
    const parsed = chooseCoverSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { placeId, stillId } = parsed.data
    const [place, still] = await Promise.all([places.findById(placeId), stills.findById(stillId)])
    if (!place || still?.placeId !== placeId) return { ok: false, error: 'not-found' }
    const saved = await places.saveIfSame({ ...place, coverStillId: stillId })
    return saved ? { ok: true, value: saved } : { ok: false, error: 'changed-meanwhile' }
  }

/** Every still of one place with an address, for changing its cover later. */
export const getStills =
  ({ stills, media }: Pick<StillDeps, 'stills' | 'media'>) =>
  async (placeId: string): Promise<ShownStill[]> => {
    const own = (await stills.list())
      .filter((still) => still.placeId === placeId)
      .sort((a, b) => a.position - b.position)
    const urls = own.length > 0 ? await media.urlsFor(own.map(({ path }) => path)) : {}
    return own.map((still) => ({ ...still, src: urls[still.path] ?? null }))
  }
