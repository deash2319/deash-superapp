import type { DateKey } from '../domain/nook-day.entity'
import type { ReadingDay } from '../domain/nook-streak.entity'

/** The days each person read. */
export type ReadingDayRepository = {
  list: () => Promise<ReadingDay[]>
  /** Counts a day as read by the signed-in person; a day already counted stays as it is. */
  mark: (readOn: DateKey) => Promise<void>
}
