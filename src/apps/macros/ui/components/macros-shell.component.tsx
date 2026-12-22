'use client'

import { CalendarDaysIcon, ChartColumnIcon, ImagesIcon, SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { supabaseEnv } from '@/lib/supabase/env'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { LoadingState } from '@/lib/ui/states'
import type { MacrosOverview } from '../../server/macros.container'
import { MacrosStore } from './macros-store.component'

const TABS = [
  { href: '/macros', label: 'Today', Icon: CalendarDaysIcon },
  { href: '/macros/week', label: 'Week', Icon: ChartColumnIcon },
  { href: '/macros/photos', label: 'Photos', Icon: ImagesIcon },
  { href: '/macros/settings', label: 'Settings', Icon: SettingsIcon },
] as const

const isCurrent = (pathname: string, href: string) =>
  href === '/macros' ? pathname === href : pathname.startsWith(href)

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

const MacrosNav = () => {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Macros"
      className="fixed right-0 left-(--sidebar-room,0px) bottom-0 z-10 mx-auto flex max-w-lg border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(pathname, href) ? 'page' : undefined}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-(--macros-link)"
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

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
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  if (!isInBrowser) return <LoadingState />
  return (
    <MacrosStore start={supabaseEnv() ? 'database' : 'sample'} initial={initial}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {children}
        <AllAppsLink />
      </div>
      <MacrosNav />
      <FeedbackScreenTracker appSlug="macros" />
    </MacrosStore>
  )
}
