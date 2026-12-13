import { createContext, useContext, type Dispatch } from 'react'
import type { Badge, BadgeChange } from '../../domain/calendar-badge.entity'
import { dateKey } from '../../domain/calendar-day.entity'
import {
  skipOccurrence,
  type CalendarEvent,
  type EventDraft,
} from '../../domain/calendar-event.entity'

/** Everything the screens show. Held in the browser for now, starting from mock data. */
export type CalendarData = {
  /** The signed-in household member. */
  userId: string
  badges: Badge[]
  events: CalendarEvent[]
  /** Events this person has acknowledged in the "new since you were last here" sheet. */
  seenEventIds: string[]
}

export type CalendarAction =
  | { type: 'replaceAll'; data: CalendarData }
  | { type: 'addEvent'; draft: EventDraft; now: Date }
  | { type: 'saveEvent'; id: string; draft: EventDraft }
  | { type: 'deleteEvents'; ids: readonly string[] }
  | { type: 'restoreEvents'; events: readonly CalendarEvent[] }
  | { type: 'skipDay'; id: string; day: Date }
  | { type: 'unskipDay'; id: string; day: Date }
  | { type: 'saveBadge'; id: string; change: BadgeChange }
  | { type: 'markSeen'; ids: readonly string[] }

const newId = () => crypto.randomUUID()

const byStart = (a: CalendarEvent, b: CalendarEvent) => a.startsAt.getTime() - b.startsAt.getTime()

/** Deletes only hide rows here; the database version sets is_deleted (ADR-0003). */
export const calendarReducer = (data: CalendarData, action: CalendarAction): CalendarData => {
  switch (action.type) {
    case 'replaceAll':
      return action.data
    case 'addEvent': {
      const added: CalendarEvent = {
        ...action.draft,
        id: newId(),
        skippedDates: [],
        createdBy: data.userId,
        createdAt: action.now,
      }
      return { ...data, events: [...data.events, added].sort(byStart) }
    }
    case 'saveEvent':
      return {
        ...data,
        events: data.events
          .map((item) => (item.id === action.id ? { ...item, ...action.draft } : item))
          .sort(byStart),
      }
    case 'deleteEvents':
      return { ...data, events: data.events.filter((item) => !action.ids.includes(item.id)) }
    case 'restoreEvents': {
      const missing = action.events.filter(
        (restored) => !data.events.some((item) => item.id === restored.id),
      )
      return { ...data, events: [...data.events, ...missing].sort(byStart) }
    }
    case 'skipDay':
      return {
        ...data,
        events: data.events.map((item) =>
          item.id === action.id
            ? { ...item, skippedDates: skipOccurrence(item, action.day) }
            : item,
        ),
      }
    case 'unskipDay':
      return {
        ...data,
        events: data.events.map((item) =>
          item.id === action.id
            ? {
                ...item,
                skippedDates: item.skippedDates.filter((key) => key !== dateKey(action.day)),
              }
            : item,
        ),
      }
    case 'saveBadge':
      return {
        ...data,
        badges: data.badges.map((badge) =>
          badge.id === action.id ? { ...badge, ...action.change } : badge,
        ),
      }
    case 'markSeen':
      return {
        ...data,
        seenEventIds: Array.from(new Set([...data.seenEventIds, ...action.ids])),
      }
  }
}

type CalendarStore = {
  data: CalendarData
  dispatch: Dispatch<CalendarAction>
  /** The current minute; the views move on to a new day by themselves. */
  now: Date
}

export const CalendarStoreContext = createContext<CalendarStore | null>(null)

export const useCalendarStore = () => {
  const store = useContext(CalendarStoreContext)
  if (!store) throw new Error('useCalendarStore needs <CalendarShell> around it')
  return store
}
