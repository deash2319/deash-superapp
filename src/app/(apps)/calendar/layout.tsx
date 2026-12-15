import '@/apps/calendar/calendar.theme.css'
import { Space_Grotesk } from 'next/font/google'
import { Suspense } from 'react'
import { calendarManifest, CalendarShell, loadCalendarStart } from '@/apps/calendar'
import { appMetadata } from '@/lib/app-metadata'
import { supabaseEnv } from '@/lib/supabase/env'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(calendarManifest)

const display = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-calendar-display',
})

/**
 * The shell holds the app's data, so it lives here and stays put between views. With Supabase
 * set up it reads the calendar on the server for the first screen (ADR-0015) and saves to the
 * database; without it (a fresh clone) it runs on sample data. The sun and moon pill sits in the
 * shell's header row, so it is `inline` here.
 */
const CalendarLayout = ({ children }: LayoutProps<'/calendar'>) => (
  <div className={`${display.variable} flex flex-1 flex-col`}>
    <Suspense fallback={<LoadingState />}>
      <AppFrame slug="calendar" pill="inline" load={loadCalendarStart}>
        {(initial) => (
          <CalendarShell isLive={Boolean(supabaseEnv())} initial={initial}>
            {children}
          </CalendarShell>
        )}
      </AppFrame>
    </Suspense>
  </div>
)

export default CalendarLayout
