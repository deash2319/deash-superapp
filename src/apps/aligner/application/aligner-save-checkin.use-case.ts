import type { Result } from '@/lib/result'
import { PHOTO_ANGLES, type AlignerError } from '../domain/aligner.constants'
import {
  hasAnyPhoto,
  photoNoteSchema,
  takenOnSchema,
  type PhotoAngle,
  type PhotoCheckin,
} from '../domain/aligner-photo-checkin.entity'
import type { NewId } from './aligner.ports'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'
import type { PhotoRepository } from './aligner-photo.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

type SaveCheckinDeps = {
  treatments: TreatmentRepository
  checkins: PhotoCheckinRepository
  photos: PhotoRepository
  newId: NewId
}

/** A week's photos as entered: `id` null adds a check-in, an id changes that one. */
export type CheckinDraft = {
  id: string | null
  /** `YYYY-MM-DD`; kept as it was when an existing check-in is changed. */
  takenOn: string
  note: string
  /** Newly picked photos; angles left out keep the photo they had. */
  newPhotos: Partial<Record<PhotoAngle, Blob>>
}

/** Saves a week's photos and note, uploading only the photos that were picked again. */
export const saveCheckin =
  ({ treatments, checkins, photos, newId }: SaveCheckinDeps) =>
  async (draft: CheckinDraft): Promise<Result<PhotoCheckin, AlignerError>> => {
    const note = photoNoteSchema.safeParse(draft.note)
    const takenOn = takenOnSchema.safeParse(draft.takenOn)
    if (!note.success || !takenOn.success) return { ok: false, error: 'invalid-input' }
    const treatment = await treatments.findCurrent()
    if (!treatment) return { ok: false, error: 'no-treatment' }

    const existing = draft.id ? await checkins.findById(draft.id) : null
    if (draft.id && !existing) return { ok: false, error: 'not-found' }
    const id = existing?.id ?? newId()

    const paths = await Promise.all(
      PHOTO_ANGLES.map(async (angle) => {
        const photo = draft.newPhotos[angle]
        if (!photo) return [angle, existing?.photos[angle] ?? null] as const
        const path = `${treatment.id}/${id}/${angle}-${newId()}.jpg`
        await photos.save(path, photo)
        return [angle, path] as const
      }),
    )
    const photoPaths = Object.fromEntries(paths) as PhotoCheckin['photos']
    if (!hasAnyPhoto(photoPaths)) return { ok: false, error: 'invalid-input' }

    const checkin: PhotoCheckin = {
      id,
      treatmentId: treatment.id,
      takenOn: existing?.takenOn ?? takenOn.data,
      note: note.data,
      photos: photoPaths,
    }
    await checkins.save(checkin)
    return { ok: true, value: checkin }
  }
