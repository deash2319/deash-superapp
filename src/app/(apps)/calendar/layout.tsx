import '@/apps/calendar/calendar.theme.css'
import { Space_Grotesk } from 'next/font/google'
import { calendarManifest, CalendarShell } from '@/apps/calendar'
import { appMetadata } from '@/lib/app-metadata'
import { supabaseEnv } from '@/lib/supabase/env'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(calendarManifest)

const display = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-calendar-display',
})

/**
 * The shell holds the app's data, so it lives here and stays put between views. With Supabase
 * set up it saves to the database; without it (a fresh clone) it runs on sample data. The sun and
 * moon pill sits in the shell's header row, so it is `inline` here.
 */
const CalendarLayout = ({ children }: LayoutProps<'/calendar'>) => (
  <div className={`${display.variable} flex flex-1 flex-col`}>
    <AppTheme slug="calendar" pill="inline">
      <CalendarShell isLive={Boolean(supabaseEnv())}>{children}</CalendarShell>
    </AppTheme>
  </div>
)

export default CalendarLayout
