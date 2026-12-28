import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import type { PhotoAngle, PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import {
  orderCheckins,
  sharedAngles,
  type PhotoComparison,
} from '../domain/aligner-photo-comparison.entity'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'
import type { PhotoComparisonRepository } from './aligner-photo-comparison.repository'
import type { PhotoRepository } from './aligner-photo.repository'
import type { ComparePhoto, CompareSide, NewId, PhotoComparer } from './aligner.ports'

type CompareDeps = {
  checkins: PhotoCheckinRepository
  photos: PhotoRepository
  comparisons: PhotoComparisonRepository
  comparer: PhotoComparer
  newId: NewId
  now?: () => Date
}

export type ComparePair = { firstId: string; secondId: string }

export type CompareRequest = ComparePair & {
  /** True for "Run again": read the photos afresh and replace the saved comparison. */
  fresh: boolean
}

type LoadedPair = Result<{ earlier: PhotoCheckin; later: PhotoCheckin }, AlignerError>

/** Both check-ins, earlier first; they must be two different weeks of the same treatment. */
const loadPair = async (
  checkins: PhotoCheckinRepository,
  { firstId, secondId }: ComparePair,
): Promise<LoadedPair> => {
  if (firstId === secondId) return { ok: false, error: 'invalid-input' }
  const [first, second] = await Promise.all([
    checkins.findById(firstId),
    checkins.findById(secondId),
  ])
  if (!first || !second || first.treatmentId !== second.treatmentId) {
    return { ok: false, error: 'not-found' }
  }
  return { ok: true, value: orderCheckins(first, second) }
}

/** The check-in's photos at these angles; a photo that can't be read is left out. */
const readSide = async (
  photos: PhotoRepository,
  checkin: PhotoCheckin,
  angles: readonly PhotoAngle[],
): Promise<CompareSide> => {
  const read = await Promise.all(
    angles.map(async (angle): Promise<ComparePhoto | null> => {
      const path = checkin.photos[angle]
      const photo = path === null ? null : await photos.read(path)
      return photo && { ...photo, angle }
    }),
  )
  return { takenOn: checkin.takenOn, photos: read.filter((photo) => photo !== null) }
}

/** The saved comparison of two check-ins, if one was made; reading it changes nothing. */
export const getComparison =
  ({ checkins, comparisons }: Pick<CompareDeps, 'checkins' | 'comparisons'>) =>
  async (pair: ComparePair): Promise<Result<PhotoComparison | null, AlignerError>> => {
    const loaded = await loadPair(checkins, pair)
    if (!loaded.ok) return loaded
    const { earlier, later } = loaded.value
    return { ok: true, value: await comparisons.findForPair(earlier.id, later.id) }
  }

/**
 * Has the AI read how the teeth changed between two weeks, and saves what it said so it
 * shows again without another call. Any household member can run it, the viewer too: it
 * changes nothing about the treatment. The old comparison is only marked deleted once the new
 * one has come back, so a failed run keeps it.
 */
export const compareCheckins =
  ({ checkins, photos, comparisons, comparer, newId, now = () => new Date() }: CompareDeps) =>
  async ({ fresh, ...pair }: CompareRequest): Promise<Result<PhotoComparison, AlignerError>> => {
    const loaded = await loadPair(checkins, pair)
    if (!loaded.ok) return loaded
    const { earlier, later } = loaded.value
    const saved = await comparisons.findForPair(earlier.id, later.id)
    if (saved && !fresh) return { ok: true, value: saved }

    const angles = sharedAngles(earlier, later)
    const [earlierSide, laterSide] = await Promise.all([
      readSide(photos, earlier, angles),
      readSide(photos, later, angles),
    ])
    const readable = angles.filter(
      (angle) =>
        earlierSide.photos.some((photo) => photo.angle === angle) &&
        laterSide.photos.some((photo) => photo.angle === angle),
    )
    if (readable.length === 0) return { ok: false, error: 'no-matching-photos' }
    const keep = (side: CompareSide) => ({
      ...side,
      photos: side.photos.filter((photo) => readable.includes(photo.angle)),
    })

    const reading = await comparer({ earlier: keep(earlierSide), later: keep(laterSide) })
    if (!reading.ok) return reading

    const comparison: PhotoComparison = {
      id: newId(),
      treatmentId: earlier.treatmentId,
      earlierCheckinId: earlier.id,
      laterCheckinId: later.id,
      reading: reading.value,
      createdAt: now(),
    }
    if (saved) await comparisons.softDelete(saved.id)
    await comparisons.save(comparison)
    return { ok: true, value: comparison }
  }
