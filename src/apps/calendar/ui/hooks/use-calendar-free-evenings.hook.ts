import { startOfDay } from '../../domain/calendar-day.entity'
import { isEveningFree } from '../../domain/calendar-evening.entity'
import { useCalendarStore } from './use-calendar-store.hook'

/**
 * Whether to mark a day's evening as free: only for who asked for it, and from today on. It goes by
 * every event, whichever badges are hidden, or a hidden plan would look like a free evening.
 */
export const useCalendarFreeEvenings = () => {
  const { data, now } = useCalendarStore()
  const today = startOfDay(now)
  return (day: Date) =>
    data.viewSettings.showsFreeEvenings && day >= today && isEveningFree(day, data.events)
}
