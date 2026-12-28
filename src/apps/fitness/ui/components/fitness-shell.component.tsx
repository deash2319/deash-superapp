'use client'

import { CalendarRangeIcon, DumbbellIcon, HistoryIcon, UserRoundIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { LoadingState } from '@/lib/ui/states'
import { liveFitness } from '../../server/fitness.client'
import type { FitnessOverview } from '../../server/fitness.container'
import { FitnessStore } from './fitness-store.component'

const TABS = [
  { href: '/fitness', label: 'Today', Icon: DumbbellIcon },
  { href: '/fitness/history', label: 'History', Icon: HistoryIcon },
  { href: '/fitness/plan', label: 'Plan', Icon: CalendarRangeIcon },
  { href: '/fitness/me', label: 'Me', Icon: UserRoundIcon },
] as const

const isCurrent = (pathname: string, href: string) =>
  href === '/fitness' ? pathname === href : pathname.startsWith(href)

/** The bottom tab bar, like Aligner Tracker's. */
export const FitnessNav = () => {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Gym"
      className="fixed right-0 left-(--sidebar-room,0px) bottom-0 z-10 mx-auto flex max-w-lg border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(pathname, href) ? 'page' : undefined}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-(--fitness-accent-text)"
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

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
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  if (!isInBrowser) return <LoadingState />
  return (
    <FitnessStore app={liveFitness} initial={initial}>
      <FeedbackScreenTracker appSlug="fitness" />
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <main className="flex flex-1 flex-col">{children}</main>
        <AllAppsLink />
      </div>
      <FitnessNav />
    </FitnessStore>
  )
}
