'use client'

import { CalendarDaysIcon, ChartColumnIcon, ImagesIcon, SettingsIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { supabaseEnv } from '@/lib/supabase/env'
import { AppPage } from '@/lib/ui/app-page'
import { AppTabBar } from '@/lib/ui/app-tab-bar'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import type { MacrosOverview } from '../../server/macros.container'
import { MacrosStore } from './macros-store.component'

const TABS = [
  { href: '/macros', label: 'Today', Icon: CalendarDaysIcon },
  { href: '/macros/week', label: 'Week', Icon: ChartColumnIcon },
  { href: '/macros/photos', label: 'Photos', Icon: ImagesIcon },
  { href: '/macros/settings', label: 'Settings', Icon: SettingsIcon },
] as const

/**
 * Holds the app's data for every screen, with the tab bar at the bottom like Aligner Tracker.
 * Days depend on the phone's time zone, so nothing below renders on the server. Data comes
 * from the database when Supabase is set up, and from sample data otherwise (local work); the
 * foods the layout read on the server (`initial`, ADR-0015) show at once, with no load.
 */
export const MacrosShell = ({
  children,
  initial,
}: {
  children: ReactNode
  initial?: MacrosOverview | null
}) => {
  const isInBrowser = useIsInBrowser()
  if (!isInBrowser) return <LoadingState />
  return (
    <MacrosStore start={supabaseEnv() ? 'database' : 'sample'} initial={initial}>
      <AppPage>{children}</AppPage>
      <AppTabBar label="Macros" tabs={TABS} />
      <FeedbackScreenTracker appSlug="macros" />
    </MacrosStore>
  )
}
