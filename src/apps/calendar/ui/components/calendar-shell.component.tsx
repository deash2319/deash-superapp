'use client'

import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AppPage } from '@/lib/ui/app-page'
import { AppThemePill } from '@/lib/ui/app-theme'
import { BottomBar } from '@/lib/ui/bottom-bar'
import { Button } from '@/lib/ui/button'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import { cn } from '@/lib/utils'
import { REFRESH_EVERY_MS } from '../../domain/calendar.constants'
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
      <AppPage isPanel className="px-5 pb-[calc(15rem+env(safe-area-inset-bottom))]">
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
        </footer>
      </AppPage>
      <BottomBar className="bg-background/95 backdrop-blur">
        <CalendarQuickAdd />
        <CalendarNav />
      </BottomBar>
      <CalendarNewEventsSheet />
    </>
  )
}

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
  const isInBrowser = useIsInBrowser()
  const [live] = useState(() => (isLive ? createLiveCalendarBackend() : undefined))
  return isInBrowser ? (
    <CalendarStore live={live} initial={initial} refreshEveryMs={REFRESH_EVERY_MS}>
      <CalendarFrame>{children}</CalendarFrame>
    </CalendarStore>
  ) : (
    <LoadingState />
  )
}
