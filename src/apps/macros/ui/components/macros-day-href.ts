import { isDateKey, type DateKey } from '../../domain/macros-day.entity'

const TODAY_PATH = '/macros'

/** Where a day opens: Today itself for today, else Today with `?day=`. */
export const dayHref = (dateKey: DateKey, today: DateKey) =>
  dateKey === today ? TODAY_PATH : `${TODAY_PATH}?day=${dateKey}`

/**
 * The day asked for in the address, when it is one Today can show: not in the future and not
 * before the days loaded. Null means today.
 */
export const dayFromAddress = (
  day: string | undefined,
  { today, oldest }: { today: DateKey; oldest: DateKey },
): DateKey | null => (day && isDateKey(day) && day < today && day >= oldest ? day : null)
