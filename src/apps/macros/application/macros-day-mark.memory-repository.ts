import type { DayMark } from '../domain/macros-day-mark.entity'
import type { DayMarkRepository } from './macros-day-mark.repository'

type Place = Pick<DayMark, 'personId' | 'day' | 'meal'>
const keyOf = ({ personId, day, meal }: Place) => `${personId} ${day} ${meal ?? 'day'}`

/** Marks held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryDayMarkRepository = (seed: readonly DayMark[] = []): DayMarkRepository => {
  const rows = new Map(seed.map((mark) => [keyOf(mark), mark]))
  return {
    listForPerson: async (personId, since) =>
      [...rows.values()].filter((mark) => mark.personId === personId && mark.day >= since),
    set: async (mark) => {
      rows.set(keyOf(mark), mark)
    },
    clear: async (personId, day, meal) => {
      rows.delete(keyOf({ personId, day, meal }))
    },
  }
}
