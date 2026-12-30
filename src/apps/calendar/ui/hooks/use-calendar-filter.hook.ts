import { createContext, useContext } from 'react'
import { useCalendarStore, type CalendarData } from './use-calendar-store.hook'

export type CalendarFilter = {
  /** The badges turned off. Never remembered, so tomorrow nothing is missed. */
  hiddenIds: readonly string[]
  /** Turns a badge off or on; turning the last one off shows all again. */
  toggle: (badgeId: string) => void
  /** Turns a badge on, for what was just added to it. */
  show: (badgeId: string) => void
  showAll: () => void
}

const nothing = () => undefined

/** Without a provider (the hub's quick add, a screen in a test) every badge is on. */
export const CalendarFilterContext = createContext<CalendarFilter>({
  hiddenIds: [],
  toggle: nothing,
  show: nothing,
  showAll: nothing,
})

export const useCalendarFilter = () => useContext(CalendarFilterContext)

/**
 * The calendar as the screens draw it: without the events of badges that are turned off. Clash
 * hints and free evenings go by the whole calendar instead (`useCalendarStore`).
 */
export const useShownCalendar = (): CalendarData => {
  const { data } = useCalendarStore()
  const { hiddenIds } = useCalendarFilter()
  return hiddenIds.length === 0
    ? data
    : { ...data, events: data.events.filter((event) => !hiddenIds.includes(event.badgeId)) }
}
