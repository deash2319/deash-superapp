'use client'

import {
  CalendarRangeIcon,
  DumbbellIcon,
  HistoryIcon,
  UserRoundIcon,
  UsersRoundIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AppPage } from '@/lib/ui/app-page'
import { AppTabBar } from '@/lib/ui/app-tab-bar'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import { liveFitness } from '../../server/fitness.client'
import type { FitnessOverview } from '../../server/fitness.container'
import { FitnessStore } from './fitness-store.component'

const TABS = [
  { href: '/fitness', label: 'Today', Icon: DumbbellIcon },
  { href: '/fitness/history', label: 'History', Icon: HistoryIcon },
  { href: '/fitness/plan', label: 'Plan', Icon: CalendarRangeIcon },
  { href: '/fitness/friends', label: 'Friends', Icon: UsersRoundIcon },
  { href: '/fitness/me', label: 'Me', Icon: UserRoundIcon },
] as const

/**
 * Holds the app's data for every screen, read from and saved to the database, and shows the tab
 * bar. Times depend on the phone's time zone, so nothing below renders on the server, but the
 * training the layout read there (`initial`, ADR-0015) shows at once, with no load.
 */
export const FitnessShell = ({
  children,
  initial,
}: {
  children: ReactNode
  initial?: FitnessOverview | null
}) => {
  const isInBrowser = useIsInBrowser()
  if (!isInBrowser) return <LoadingState />
  return (
    <FitnessStore app={liveFitness} initial={initial}>
      <FeedbackScreenTracker appSlug="fitness" />
      <AppPage className="px-5">
        <main className="flex flex-1 flex-col">{children}</main>
      </AppPage>
      <AppTabBar label="Gym" tabs={TABS} />
    </FitnessStore>
  )
}
