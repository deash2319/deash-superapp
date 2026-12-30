import { createContext, useContext, type Dispatch } from 'react'
import type { BadgeChange } from '../../domain/calendar-badge.entity'
import { dateKey } from '../../domain/calendar-day.entity'
import {
  skipOccurrence,
  type CalendarEvent,
  type EventDraft,
} from '../../domain/calendar-event.entity'
import type { ViewSettingsChange } from '../../domain/calendar-view-settings.entity'
import type { Result } from '@/lib/result'
import type { CalendarError } from '../../domain/calendar.constants'
import type {
  CalendarBackend,
  CalendarData,
  CalendarMockStart,
} from '../../server/calendar.container'

export type { CalendarData } from '../../server/calendar.container'

export type CalendarAction =
  | { type: 'replaceAll'; data: CalendarData }
  | { type: 'addEvent'; draft: EventDraft; now: Date; id?: string }
  | { type: 'saveEvent'; id: string; draft: EventDraft; was: EventDraft }
  | { type: 'deleteEvents'; ids: readonly string[] }
  | { type: 'restoreEvents'; events: readonly CalendarEvent[] }
  | { type: 'skipDay'; id: string; day: Date }
  | { type: 'unskipDay'; id: string; day: Date }
  | {
      type: 'moveOccurrence'
      id: string
      day: Date
      copyId: string
      draft: EventDraft
      was: EventDraft
      now: Date
    }
  | { type: 'putBackOccurrence'; id: string; day: Date; copyId: string; was: EventDraft }
  | {
      type: 'moveSeries'
      id: string
      draft: EventDraft
      skippedDates: readonly string[]
      was: EventDraft
      wasSkipped: readonly string[]
    }
  | { type: 'saveBadge'; id: string; change: BadgeChange }
  | { type: 'markSeen'; ids: readonly string[] }
  | { type: 'saveViewSettings'; change: ViewSettingsChange }

const newId = () => crypto.randomUUID()

const byStart = (a: CalendarEvent, b: CalendarEvent) => a.startsAt.getTime() - b.startsAt.getTime()

/**
 * What the screens show, changed at once when someone taps (an optimistic update); the same
 * change is then saved through `saveAction`. Deletes only hide rows here; the saved version sets
 * is_deleted (ADR-0003).
 */
export const calendarReducer = (data: CalendarData, action: CalendarAction): CalendarData => {
  switch (action.type) {
    case 'replaceAll':
      return action.data
    case 'addEvent': {
      const added: CalendarEvent = {
        ...action.draft,
        id: action.id ?? newId(),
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
    case 'moveOccurrence': {
      const { id, day, copyId, draft, now } = action
      const without = calendarReducer(data, { type: 'skipDay', id, day })
      return calendarReducer(without, { type: 'addEvent', id: copyId, draft, now })
    }
    case 'putBackOccurrence': {
      const { id, day, copyId } = action
      const without = calendarReducer(data, { type: 'deleteEvents', ids: [copyId] })
      return calendarReducer(without, { type: 'unskipDay', id, day })
    }
    case 'moveSeries': {
      const { id, draft, skippedDates } = action
      return {
        ...data,
        events: data.events
          .map((item) => (item.id === id ? { ...item, ...draft, skippedDates } : item))
          .sort(byStart),
      }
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
    case 'saveViewSettings':
      return { ...data, viewSettings: { ...data.viewSettings, ...action.change } }
  }
}

/** Gives an added event its id before it is shown, so the saved row gets the same one. */
export const withEventId = (action: CalendarAction): CalendarAction =>
  action.type === 'addEvent' && !action.id ? { ...action, id: newId() } : action

const done: Result<void, CalendarError> = { ok: true, value: undefined }

/** Saves one change through the backend: the sample container, or the server and Supabase. */
export const saveAction = (
  backend: CalendarBackend,
  action: CalendarAction,
): Promise<Result<void, CalendarError>> => {
  switch (action.type) {
    case 'replaceAll':
      return Promise.resolve(done)
    case 'addEvent':
      return backend.addEvent({ id: action.id ?? newId(), draft: action.draft })
    case 'saveEvent':
      return backend.saveEvent({ id: action.id, draft: action.draft, was: action.was })
    case 'deleteEvents':
      return backend.deleteEvents(action.ids)
    case 'restoreEvents':
      return backend.restoreEvents(action.events.map((item) => item.id))
    case 'skipDay':
      return backend.skipDay({ id: action.id, day: dateKey(action.day) })
    case 'unskipDay':
      return backend.unskipDay({ id: action.id, day: dateKey(action.day) })
    case 'moveOccurrence':
      return backend.moveOccurrence({
        id: action.id,
        day: dateKey(action.day),
        copyId: action.copyId,
        draft: action.draft,
        was: action.was,
      })
    case 'putBackOccurrence':
      return backend.putBackOccurrence({
        id: action.id,
        day: dateKey(action.day),
        copyId: action.copyId,
        was: action.was,
      })
    case 'moveSeries':
      return backend.moveSeries({
        id: action.id,
        draft: action.draft,
        skippedDates: action.skippedDates,
        was: action.was,
        wasSkipped: action.wasSkipped,
      })
    case 'saveBadge':
      return backend.saveBadge({ id: action.id, change: action.change })
    case 'markSeen':
      return backend.markSeen(action.ids)
    case 'saveViewSettings':
      return backend.saveViewSettings(action.change)
  }
}

/** Why a change was not kept; `not-reached` when the server or the connection failed. */
export type SaveProblem = CalendarError | 'not-reached'

/** What a form says when its save was not kept. */
export const SAVE_COPY: Record<SaveProblem, string> = {
  'invalid-input': 'Something in that event does not look right.',
  'not-found': 'That was changed or removed on another phone.',
  'changed-meanwhile': 'That was changed on another phone, so yours was not saved.',
  'signed-out': 'You were signed out. Sign in again to save this.',
  'no-household': 'Your account is not in a household yet.',
  'not-reached': 'Could not save that. Check your connection and try again.',
}

type CalendarStore = {
  data: CalendarData
  /** Shows a change at once and saves it behind the screen; says so and reads again if it fails. */
  dispatch: Dispatch<CalendarAction>
  /**
   * Saves a change and shows it once it is kept, for a form that stays open until then. When the
   * other person got there first, the latest is on the screen by the time it answers.
   */
  save: (action: CalendarAction) => Promise<Result<void, SaveProblem>>
  /** The current minute; the views move on to a new day by themselves. */
  now: Date
  /** Only on sample data: start again from the sample calendar or from no events. */
  sample?: { restart: (start: CalendarMockStart) => void }
}

export const CalendarStoreContext = createContext<CalendarStore | null>(null)

export const useCalendarStore = () => {
  const store = useContext(CalendarStoreContext)
  if (!store) throw new Error('useCalendarStore needs <CalendarShell> around it')
  return store
}
