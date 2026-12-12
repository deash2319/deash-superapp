import { PHOTO_ANGLES } from '../domain/aligner.constants'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'
import type { OutBreakRepository } from './aligner-out-break.repository'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'
import type { PhotoRepository } from './aligner-photo.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

/** Everything the screens show. */
export type AlignerOverview = {
  treatment: Treatment | null
  breaks: OutBreak[]
  /** Newest first. */
  checkins: PhotoCheckin[]
  /** Photo path → address it can be shown from. */
  photoUrls: Record<string, string>
}

type GetOverviewDeps = {
  treatments: TreatmentRepository
  outBreaks: OutBreakRepository
  checkins: PhotoCheckinRepository
  photos: PhotoRepository
}

export const EMPTY_OVERVIEW: AlignerOverview = {
  treatment: null,
  breaks: [],
  checkins: [],
  photoUrls: {},
}

const photoPaths = (checkins: readonly PhotoCheckin[]) =>
  checkins.flatMap((checkin) =>
    PHOTO_ANGLES.map((angle) => checkin.photos[angle]).filter((path) => path !== null),
  )

/** Reads the wearer's treatment with its breaks and photo check-ins. */
export const getOverview =
  ({ treatments, outBreaks, checkins, photos }: GetOverviewDeps) =>
  async (): Promise<AlignerOverview> => {
    const treatment = await treatments.findCurrent()
    if (!treatment) return EMPTY_OVERVIEW

    const [breaks, found] = await Promise.all([
      outBreaks.listForTreatment(treatment.id),
      checkins.listForTreatment(treatment.id),
    ])
    const sorted = found.toSorted((a, b) => b.takenOn.localeCompare(a.takenOn))
    const urls = await Promise.all(
      photoPaths(sorted).map(async (path) => [path, await photos.urlFor(path)] as const),
    )
    const photoUrls = Object.fromEntries(urls.filter(([, url]) => url !== null)) as Record<
      string,
      string
    >
    return { treatment, breaks, checkins: sorted, photoUrls }
  }
