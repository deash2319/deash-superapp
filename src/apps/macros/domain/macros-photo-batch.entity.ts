import { toDateKey, type DateKey } from './macros-day.entity'

/**
 * Most photos counted in one go. Each is its own AI call on the free tier, which allows only a
 * few a minute, so a bigger batch would mostly wait.
 */
export const BATCH_PHOTOS_MAX = 10

type PhotoBatchDayInput = {
  /** When the photo was taken, from the photo itself; null when it doesn't say. */
  takenAt: Date | null
  /** The day the sheet was opened for. */
  openedFor: DateKey
  today: DateKey
  /** The oldest day the app has loaded; a photo from before it goes on the day opened. */
  oldest: DateKey
  now: Date
}

/** Midday on a day, the time an earlier day's food is logged at when nothing better is known. */
const middayOf = (key: DateKey) => {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

/**
 * The day and time a photo from a batch is logged at: when it was taken, if that is a day the app
 * shows, so a lunch photo from yesterday lands on yesterday's lunch; otherwise the day the sheet was
 * opened for, now if that is today or midday if not.
 */
export const photoBatchDay = ({ takenAt, openedFor, today, oldest, now }: PhotoBatchDayInput) => {
  if (takenAt) {
    const takenOn = toDateKey(takenAt)
    if (takenOn <= today && takenOn >= oldest) return { eatenOn: takenOn, eatenAt: takenAt }
  }
  return { eatenOn: openedFor, eatenAt: openedFor === toDateKey(now) ? now : middayOf(openedFor) }
}
