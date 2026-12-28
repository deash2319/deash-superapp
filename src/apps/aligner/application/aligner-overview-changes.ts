import { endBreak, findOpenBreak, type OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import {
  advanceTray,
  extendTray,
  resizeTreatment,
  type Treatment,
  type TreatmentSettings,
} from '../domain/aligner-treatment.entity'
import type { AlignerOverview } from './aligner-get-overview.use-case'
import type { OutBreakEntry } from './aligner-save-out-break.use-case'
import type { NextTray } from './aligner-start-next-tray.use-case'

/** The id a new row shows with until the server answers with the one it saved. */
export const PENDING_ID = 'pending'

/**
 * How one change shows on the screen. `preview` is shown straight away, before the server
 * answers, using the same rules as the use case; `apply` puts the server's answer into the data
 * that was saved before, so nothing is read again. A refused change shows the saved data again.
 */
export type AlignerChange<T> = {
  preview: (data: AlignerOverview) => AlignerOverview
  apply: (data: AlignerOverview, value: T) => AlignerOverview
}

const byId =
  <T extends { id: string }>(id: string) =>
  (row: T) =>
    row.id !== id

/** The rows with `row` in place of the one with its id, or added at the end. */
const upsert = <T extends { id: string }>(rows: readonly T[], row: T) =>
  rows.some((item) => item.id === row.id)
    ? rows.map((item) => (item.id === row.id ? row : item))
    : [...rows, row]

const newestFirst = (checkins: readonly PhotoCheckin[]) =>
  checkins.toSorted((a, b) => b.takenOn.localeCompare(a.takenOn))

const withTreatment = (data: AlignerOverview, treatment: Treatment): AlignerOverview => ({
  ...data,
  treatment,
})

const withOutBreak = (data: AlignerOverview, outBreak: OutBreak): AlignerOverview => ({
  ...data,
  breaks: upsert(data.breaks, outBreak),
})

/** A change to the treatment alone: shown with the same rule, then the saved treatment kept. */
const treatmentChange = (
  change: (treatment: Treatment) => Treatment,
): AlignerChange<Treatment> => ({
  preview: (data) => (data.treatment ? withTreatment(data, change(data.treatment)) : data),
  apply: withTreatment,
})

const removal = (remove: (data: AlignerOverview) => AlignerOverview): AlignerChange<void> => ({
  preview: remove,
  apply: (data) => remove(data),
})

export const alignerChanges = {
  /** Takes the aligners out, or puts them back in, as `toggleAligners` does. */
  toggleAligners: (now: Date): AlignerChange<OutBreak> => ({
    preview: (data) => {
      if (!data.treatment) return data
      const open = findOpenBreak(data.breaks)
      return withOutBreak(
        data,
        open
          ? endBreak(open, now)
          : { id: PENDING_ID, treatmentId: data.treatment.id, startedAt: now, endedAt: null },
      )
    },
    apply: withOutBreak,
  }),

  keepTrayLonger: () => treatmentChange((treatment) => extendTray(treatment)),

  changeTotalTrays: (by: number) => treatmentChange((treatment) => resizeTreatment(treatment, by)),

  updateTreatment: (settings: TreatmentSettings) =>
    treatmentChange((treatment) => ({ ...treatment, ...settings })),

  /** The next tray, and its history entry once the server has recorded it. */
  startNextTray: (now: Date): AlignerChange<NextTray> => ({
    preview: (data) =>
      data.treatment ? withTreatment(data, advanceTray(data.treatment, now)) : data,
    apply: (data, { treatment, trayChange }) => ({
      ...withTreatment(data, treatment),
      trayChanges: trayChange ? [...data.trayChanges, trayChange] : data.trayChanges,
    }),
  }),

  /** A break added or corrected by hand. */
  saveOutBreak: ({ id, times }: OutBreakEntry): AlignerChange<OutBreak> => ({
    preview: (data) => {
      if (!data.treatment) return data
      const existing = id ? data.breaks.find((item) => item.id === id) : undefined
      if (id && !existing) return data
      return withOutBreak(
        data,
        existing
          ? { ...existing, ...times }
          : { id: PENDING_ID, treatmentId: data.treatment.id, ...times },
      )
    },
    apply: withOutBreak,
  }),

  deleteOutBreak: (id: string) =>
    removal((data) => ({ ...data, breaks: data.breaks.filter(byId(id)) })),

  /**
   * A week's photos. They have to be uploaded first, so nothing shows early; the saved check-in
   * goes in its place, newest first.
   */
  saveCheckin: (): AlignerChange<PhotoCheckin> => ({
    preview: (data) => data,
    apply: (data, checkin) => ({ ...data, checkins: newestFirst(upsert(data.checkins, checkin)) }),
  }),

  deleteCheckin: (id: string) =>
    removal((data) => ({ ...data, checkins: data.checkins.filter(byId(id)) })),
}
