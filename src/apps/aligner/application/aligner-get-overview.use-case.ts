import { PHOTO_ANGLES } from '../domain/aligner.constants'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { TrayChange } from '../domain/aligner-tray-change.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'
import type { OutBreakRepository } from './aligner-out-break.repository'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'
import type { PhotoRepository } from './aligner-photo.repository'
import type { TrayChangeRepository } from './aligner-tray-change.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

/** Everything the screens show. */
export type AlignerOverview = {
  treatment: Treatment | null
  breaks: OutBreak[]
  /** Every tray change, oldest first, so past days show the tray worn then. */
  trayChanges: TrayChange[]
  /** Newest first. */
  checkins: PhotoCheckin[]
  /** Photo path → address it can be shown from. */
  photoUrls: Record<string, string>
}

type OverviewDeps = {
  outBreaks: OutBreakRepository
  checkins: PhotoCheckinRepository
  photos: PhotoRepository
  trayChanges: TrayChangeRepository
}

type GetOverviewDeps = OverviewDeps & { treatments: TreatmentRepository }

export const EMPTY_OVERVIEW: AlignerOverview = {
  treatment: null,
  breaks: [],
  trayChanges: [],
  checkins: [],
  photoUrls: {},
}

const photoPaths = (checkins: readonly PhotoCheckin[]) =>
  checkins.flatMap((checkin) =>
    PHOTO_ANGLES.map((angle) => checkin.photos[angle]).filter((path) => path !== null),
  )

/** Gathers one treatment's breaks, tray changes, photo check-ins (newest first) and photo addresses. */
export const overviewOf =
  ({ outBreaks, checkins, photos, trayChanges }: OverviewDeps) =>
  async (treatment: Treatment): Promise<AlignerOverview> => {
    const [breaks, found, changes] = await Promise.all([
      outBreaks.listForTreatment(treatment.id),
      checkins.listForTreatment(treatment.id),
      trayChanges.listForTreatment(treatment.id),
    ])
    const sorted = found.toSorted((a, b) => b.takenOn.localeCompare(a.takenOn))
    const photoUrls = await photos.urlsFor(photoPaths(sorted))
    return { treatment, breaks, trayChanges: changes, checkins: sorted, photoUrls }
  }

/** Reads the wearer's treatment with its breaks and photo check-ins. */
export const getOverview =
  ({ treatments, ...deps }: GetOverviewDeps) =>
  async (): Promise<AlignerOverview> => {
    const treatment = await treatments.findCurrent()
    return treatment ? overviewOf(deps)(treatment) : EMPTY_OVERVIEW
  }
