import type { RestAlert } from '../domain/fitness-rest-alert.entity'
import type { RestAlertQueue, RestAlertRepository } from './fitness-rest-alert.repository'

type Row = RestAlert & { sentAt: Date | null; isDeleted: boolean }

/** Rest alerts in memory, for tests and sample data (ADR-0007): both sides of the table. */
export const createMemoryRestAlerts = (): RestAlertRepository &
  RestAlertQueue & { rows: () => Row[] } => {
  let rows: Row[] = []
  const isPending = (row: Row) => row.sentAt === null && !row.isDeleted
  return {
    rows: () => rows.map((row) => ({ ...row })),
    replace: async (alert) => {
      rows = rows.map((row) =>
        row.personId === alert.personId && isPending(row) ? { ...row, isDeleted: true } : row,
      )
      rows.push({ ...alert, sentAt: null, isDeleted: false })
    },
    cancel: async (personId) => {
      rows = rows.map((row) =>
        row.personId === personId && isPending(row) ? { ...row, isDeleted: true } : row,
      )
    },
    listDue: async (since, now) =>
      rows
        .filter((row) => isPending(row) && row.dueAt <= now && row.dueAt > since)
        .map(({ id, personId, workoutId, exerciseName, dueAt }) => ({
          id,
          personId,
          workoutId,
          exerciseName,
          dueAt,
        })),
    claim: async (id, at) => {
      const row = rows.find((item) => item.id === id && isPending(item))
      if (!row) return false
      row.sentAt = at
      return true
    },
  }
}
