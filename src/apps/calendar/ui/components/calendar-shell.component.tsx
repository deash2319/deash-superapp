'use client'

import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { LoadingState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { createLiveCalendarBackend } from '../../server/calendar-live.backend'
import type { CalendarData } from '../../server/calendar.container'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { useCalendarTimeZone } from '../hooks/use-calendar-time-zone.hook'
import { CalendarBadges } from './calendar-badges.component'
import { CalendarNav } from './calendar-nav.component'
import { CalendarNewEventsSheet } from './calendar-new-events-sheet.component'
import { CalendarQuickAdd } from './calendar-quick-add.component'
import { CalendarStore } from './calendar-store.component'

const HELP =
  'For several days say "aug 10 to aug 15"; for one whole day say "all day tomorrow"; to repeat, add "every week", "daily", "every monday" or "monthly". "Cancel dinner fri" removes the whole event, every repeat included.'

const SampleControls = () => {
  const { sample } = useCalendarStore()
  if (!sample) return null
  return (
    <p>
      Sample data, kept in this browser only.{' '}
      <button type="button" className="min-h-11 underline" onClick={() => sample.restart('sample')}>
        Reset
      </button>{' '}
      ·{' '}
      <button type="button" className="min-h-11 underline" onClick={() => sample.restart('empty')}>
        Start empty
      </button>
    </p>
  )
}

const CalendarFrame = ({ children }: { children: ReactNode }) => {
  useCalendarTimeZone()
  return (
    <>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(15rem+env(safe-area-inset-bottom))]">
        <header className="mb-3 flex items-center justify-between gap-3">
          <h1 className={cn('calendar-display type-title font-bold tracking-tight')}>
            deash&apos;s cal!
          </h1>
          <div className="flex items-center gap-1">
            <AppThemePill />
            <CalendarBadges />
            <Button asChild variant="ghost" size="icon">
              <Link href="/calendar/settings" aria-label="Settings">
                <SettingsIcon />
              </Link>
            </Button>
          </div>
          <FeedbackScreenTracker appSlug="calendar" />
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-8 flex flex-col gap-2 text-center type-caption">
          <p>{HELP}</p>
          <SampleControls />
          <AllAppsLink />
        </footer>
      </div>
      <div className="fixed right-0 left-(--sidebar-room,0px) bottom-0 z-10 mx-auto w-full max-w-lg border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <CalendarQuickAdd />
        <CalendarNav />
      </div>
      <CalendarNewEventsSheet />
    </>
  )
}

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

/**
 * Holds the calendar for every view, with the quick-add bar above the bottom bar, and the new-events sheet.
 * Days depend on the phone's time zone, so nothing below renders on the server; the data it
 * starts from still comes with the page.
 */
type CalendarShellProps = {
  /** True when Supabase is set up: the calendar is read from and saved to the database. */
  isLive?: boolean
  /** The calendar as the server read it for the page; null loads it from the phone. */
  initial?: CalendarData | null
  children: ReactNode
}

export const CalendarShell = ({ isLive = false, initial, children }: CalendarShellProps) => {
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  const [live] = useState(() => (isLive ? createLiveCalendarBackend() : undefined))
  return isInBrowser ? (
    <CalendarStore live={live} initial={initial}>
      <CalendarFrame>{children}</CalendarFrame>
    </CalendarStore>
  ) : (
    <LoadingState />
  )
}
