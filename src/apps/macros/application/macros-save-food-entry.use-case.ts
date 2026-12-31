import type { Result } from '@/lib/result'
import type { MacrosError } from '../domain/macros.constants'
import { z } from 'zod'
import {
  foodEntryDraftSchema,
  photoPathFor,
  type FoodEntry,
  type FoodEntryDraft,
} from '../domain/macros-food-entry.entity'
import type { MealPhotoRepository, MealThumbnail, NewId } from './macros.ports'
import type { FoodEntryRepository } from './macros-food-entry.repository'

type SaveFoodEntryDeps = {
  entries: FoodEntryRepository
  photos: MealPhotoRepository
  newId: NewId
  personId: string
}

/** Thumbnails are small (about 480 px), so anything near this is not one. */
export const MAX_THUMBNAIL_BASE64_LENGTH = 400_000

const thumbnailSchema = z.object({
  mimeType: z.literal('image/jpeg'),
  base64: z.string().min(1).max(MAX_THUMBNAIL_BASE64_LENGTH),
})

/**
 * A food to save: `id` null adds it, an id changes that entry. `photo` is a new thumbnail to
 * keep with it, for the photo gallery; without one the entry keeps `draft.photoPath`.
 */
export type FoodEntryInput = {
  id: string | null
  draft: FoodEntryDraft
  photo?: MealThumbnail | null
}

/**
 * Logs a food, or corrects one already logged, keeping a new meal photo when one is sent. The
 * photo is written first, so an entry never points at a file that is not there.
 */
export const saveFoodEntry =
  ({ entries, photos, newId, personId }: SaveFoodEntryDeps) =>
  async ({ id, draft, photo = null }: FoodEntryInput): Promise<Result<FoodEntry, MacrosError>> => {
    const parsed = foodEntryDraftSchema.safeParse(draft)
    const thumbnail = photo === null ? null : thumbnailSchema.safeParse(photo)
    if (!parsed.success || thumbnail?.success === false)
      return { ok: false, error: 'invalid-input' }

    const existing = id ? await entries.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }
    const entryId = existing?.id ?? newId()
    // A new photo gets a new file: files are written once, so a changed photo cannot reuse a name.
    const photoPath = thumbnail ? photoPathFor(parsed.data.eatenOn, newId()) : parsed.data.photoPath
    if (thumbnail && photoPath) await photos.save(photoPath, thumbnail.data)
    const entry: FoodEntry = {
      ...parsed.data,
      id: entryId,
      // An edit keeps the entry with whoever ate it.
      personId: existing?.personId ?? personId,
      photoPath,
      photoUrl: null,
      parts: parsed.data.parts === undefined ? existing?.parts : parsed.data.parts,
    }
    await entries.save(entry)
    return { ok: true, value: entry }
  }
