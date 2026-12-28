import { addDays, startOfDay } from './aligner-day.entity'
import type { Treatment } from './aligner-treatment.entity'

/** The moment a tray was put in. It is worn until the next change. */
export type TrayChange = {
  id: string
  treatmentId: string
  tray: number
  startedAt: Date
}

/** The change that starts the treatment's tray in use. */
export const trayChangeOf = (treatment: Treatment, id: string): TrayChange => ({
  id,
  treatmentId: treatment.id,
  tray: treatment.currentTray,
  startedAt: treatment.trayStartedAt,
})

/**
 * The tray worn at a moment. From the tray in use's start, that tray; before it, the last
 * recorded change by then. The treatment itself wins over the history, so a correction made in
 * Settings shows straight away. Before any known change, the earliest known tray is the best guess.
 */
export const trayAt = (treatment: Treatment, changes: readonly TrayChange[], at: Date) => {
  if (at >= treatment.trayStartedAt) return treatment.currentTray
  const earlier = changes
    .filter((change) => change.startedAt < treatment.trayStartedAt)
    .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
  const last = earlier.findLast((change) => change.startedAt <= at)
  return (last ?? earlier[0])?.tray ?? treatment.currentTray
}

/** The tray worn on a day: the one in at the end of it, or right now for today. */
export const trayOnDay = (
  treatment: Treatment,
  changes: readonly TrayChange[],
  day: Date,
  now: Date,
) => {
  const endOfDay = new Date(addDays(startOfDay(day), 1).getTime() - 1)
  return trayAt(treatment, changes, endOfDay < now ? endOfDay : now)
}
