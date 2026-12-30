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
import { useCalendarIsWide } from '../hooks/use-calendar-is-wide.hook'
import { useCalendarQuickAdd } from '../hooks/use-calendar-quick-add.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { useCalendarTimeZone } from '../hooks/use-calendar-time-zone.hook'
import {
  CalendarBadgeFilter,
  CalendarFilterLine,
  CalendarFilterProvider,
} from './calendar-filter.component'
import { CalendarNav } from './calendar-nav.component'
import { CalendarNewEventsSheet } from './calendar-new-events-sheet.component'
import { CalendarQuickAddDesktop } from './calendar-quick-add-desktop.component'
import { CalendarQuickAddBar } from './calendar-quick-add.component'
import { CalendarStore } from './calendar-store.component'

const HELP =
  'For several days say "aug 10 to aug 15"; for one whole day say "all day tomorrow"; to repeat, add "every week", "daily", "every monday" or "monthly". "Cancel dinner fri" removes the whole event, every repeat included.'

const SampleControls = () => {
  const { sample } = useCalendarStore()
  if (!sample) return null
  return (
    <p className="type-caption">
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

/**
 * The title, who events are for, light or dark, and Settings: the same on every screen. The badges
 * have a row of their own on a phone, where there is no room for them beside the rest.
 */
const CalendarHeader = ({ isWide }: { isWide: boolean }) => (
  <header className={cn('flex items-center gap-1', isWide ? 'mb-3' : 'mb-2 flex-wrap')}>
    <h1 className="calendar-display mr-auto type-title font-bold tracking-tight">
      deash&apos;s cal!
    </h1>
    <AppThemePill />
    <CalendarBadgeFilter className={isWide ? 'mx-1' : 'order-last -mt-1 basis-full'} />
    <Button asChild variant="ghost" size="icon">
      <Link href="/calendar/settings" aria-label="Settings">
        <SettingsIcon />
      </Link>
    </Button>
    <FeedbackScreenTracker appSlug="calendar" />
  </header>
)

/**
 * On a phone, a column with the quick add and the views in a bar at the bottom. On a laptop in Wide
 * (`data-desktop`), the whole window: the quick add goes under the header, and each view draws its
 * own switch (ADR-0021). `children` keep their place between the two, so what is open or typed
 * there stays when a window is made narrow.
 */
const CalendarFrame = ({ children }: { children: ReactNode }) => {
  useCalendarTimeZone()
  const isWide = useCalendarIsWide()
  const quickAdd = useCalendarQuickAdd()
  return (
    <>
      <AppPage
        isPanel={!isWide}
        className={
          isWide
            ? 'h-dvh min-h-[38rem] max-w-none flex-none px-8 pt-6 pb-6'
            : 'px-5 pb-[calc(15rem+env(safe-area-inset-bottom))]'
        }
      >
        <CalendarHeader isWide={isWide} />
        {isWide && <CalendarQuickAddDesktop quickAdd={quickAdd} help={HELP} />}
        <CalendarFilterLine className={isWide ? '-mb-4 pt-2' : '-mt-1'} />
        <main
          data-desktop={isWide ? true : undefined}
          className={cn('flex-1', isWide && 'flex min-h-0 flex-col pt-4')}
        >
          {children}
        </main>
        {isWide ? (
          <SampleControls />
        ) : (
          <footer className="mt-8 flex flex-col gap-2 text-center type-caption">
            <p>{HELP}</p>
            <SampleControls />
          </footer>
        )}
      </AppPage>
      {!isWide && (
        <BottomBar className="bg-background/95 backdrop-blur">
          <CalendarQuickAddBar quickAdd={quickAdd} />
          <CalendarNav />
        </BottomBar>
      )}
      <CalendarNewEventsSheet />
    </>
  )
}

/**
 * Holds the calendar for every view, with the quick add and the new-events sheet.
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
      <CalendarFilterProvider>
        <CalendarFrame>{children}</CalendarFrame>
      </CalendarFilterProvider>
    </CalendarStore>
  ) : (
    <LoadingState />
  )
}
