'use client'

import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo, useReducer, useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { Button } from '@/lib/ui/button'
import { LoadingState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { createCalendarMocks, createEmptyCalendar } from '../calendar-mock.constants'
import { useCalendarNow } from '../hooks/use-calendar-now.hook'
import { calendarReducer, CalendarStoreContext } from '../hooks/use-calendar-store.hook'
import { CalendarBadges } from './calendar-badges.component'
import { CalendarNewEventsSheet } from './calendar-new-events-sheet.component'
import { CalendarQuickAdd } from './calendar-quick-add.component'

const VIEWS = [
  { href: '/calendar', label: 'Agenda' },
  { href: '/calendar/week', label: 'Week' },
  { href: '/calendar/month', label: 'Month' },
] as const

const CalendarViewTabs = () => {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Calendar views"
      className="mb-4 flex gap-1 rounded-(--radius) bg-secondary p-1"
    >
      {VIEWS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="flex h-10 flex-1 items-center justify-center rounded-[calc(var(--radius)-0.25rem)] text-sm font-medium text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

const HELP =
  'For several days say "aug 10 to aug 15"; for one whole day say "all day tomorrow"; to repeat, add "every week", "daily", "every monday" or "monthly". "Cancel dinner fri" removes the whole event, every repeat included.'

const CalendarStore = ({ children }: { children: ReactNode }) => {
  const now = useCalendarNow()
  const [data, dispatch] = useReducer(calendarReducer, now, createCalendarMocks)
  const store = useMemo(() => ({ data, dispatch, now }), [data, now])
  return (
    <CalendarStoreContext.Provider value={store}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(10rem+env(safe-area-inset-bottom))]">
        <header className="mb-3 flex items-center justify-between gap-3">
          <h1 className={cn('calendar-display type-title font-bold tracking-tight')}>
            deash&apos;s cal!
          </h1>
          <div className="flex items-center gap-1">
            <CalendarBadges />
            <Button asChild variant="ghost" size="icon">
              <Link href="/calendar/settings" aria-label="Settings">
                <SettingsIcon />
              </Link>
            </Button>
          </div>
          <FeedbackScreenTracker appSlug="calendar" />
        </header>
        <CalendarViewTabs />
        <main className="flex-1">{children}</main>
        <footer className="mt-8 flex flex-col gap-2 text-center type-caption">
          <p>{HELP}</p>
          <p>
            Sample data, kept in this browser only.{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() =>
                dispatch({ type: 'replaceAll', data: createCalendarMocks(new Date()) })
              }
            >
              Reset
            </button>{' '}
            ·{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => dispatch({ type: 'replaceAll', data: createEmptyCalendar() })}
            >
              Start empty
            </button>
          </p>
          <AllAppsLink />
        </footer>
      </div>
      <CalendarQuickAdd />
      <CalendarNewEventsSheet />
    </CalendarStoreContext.Provider>
  )
}

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

/**
 * Holds the calendar for every view, with the quick-add bar and the new-events sheet.
 * Days depend on the phone's time zone, so nothing below renders on the server.
 */
export const CalendarShell = ({ children }: { children: ReactNode }) => {
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  return isInBrowser ? <CalendarStore>{children}</CalendarStore> : <LoadingState />
}
