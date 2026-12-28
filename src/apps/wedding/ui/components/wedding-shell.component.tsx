'use client'

import {
  BriefcaseIcon,
  CircleCheckIcon,
  HouseIcon,
  UsersIcon,
  UtensilsIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { supabaseEnv } from '@/lib/supabase/env'
import { LoadingState } from '@/lib/ui/states'
import { WEDDING_TABS, type WeddingTabHref } from '../../domain/wedding.constants'
import type { WeddingOverview } from '../../server/wedding.container'
import { WeddingStore } from './wedding-store.component'

/** Each tab's icon. The tabs themselves come from `WEDDING_TABS`, which the sidebar reads too. */
const TAB_ICONS: Record<WeddingTabHref, LucideIcon> = {
  '/wedding': HouseIcon,
  '/wedding/guests': UsersIcon,
  '/wedding/seating': UtensilsIcon,
  '/wedding/expenses': WalletIcon,
  '/wedding/vendors': BriefcaseIcon,
  '/wedding/todo': CircleCheckIcon,
}

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

const isCurrent = (pathname: string, href: string) =>
  href === '/wedding' ? pathname === href : pathname.startsWith(href)

const WeddingNav = ({ pathname }: { pathname: string | null }) => (
  <nav
    aria-label="Wedding Planner"
    className="fixed right-0 bottom-0 left-(--sidebar-room,0px) z-10 mx-auto flex max-w-lg border-t bg-(--wedding-bar) pb-[env(safe-area-inset-bottom)] lg:hidden"
  >
    {WEDDING_TABS.map(({ href, label }) => {
      const Icon = TAB_ICONS[href]
      return (
        <Link
          key={href}
          href={href}
          aria-current={pathname && isCurrent(pathname, href) ? 'page' : undefined}
          className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-(--wedding-link)"
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      )
    })}
  </nav>
)

/** Reads the address, which a page with a guest's id only knows when it is opened. */
const CurrentNav = () => <WeddingNav pathname={usePathname()} />

/**
 * Every screen of the app, with the six-tab bar at the bottom like Aligner Tracker's. From 1024 px
 * the shared sidebar holds the tabs instead, and a screen with a desktop layout (`data-desktop` on
 * its main) gets the full width; the others stay a centred phone column (ADR-0021). Countdowns
 * and due dates depend on the phone's day, so the screens only render in the browser. The data
 * comes from the database when Supabase is set up, and from sample data otherwise (local work);
 * the planner the layout read on the server (`initial`, ADR-0015) shows at once, with no load.
 */
export const WeddingShell = ({
  children,
  initial,
}: {
  children: ReactNode
  initial?: WeddingOverview | null
}) => {
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  return (
    <>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0 lg:has-data-desktop:max-w-none">
        {isInBrowser ? (
          <WeddingStore start={supabaseEnv() ? 'database' : 'sample'} initial={initial}>
            {children}
            <AllAppsLink />
          </WeddingStore>
        ) : (
          <LoadingState />
        )}
      </div>
      <Suspense fallback={<WeddingNav pathname={null} />}>
        <CurrentNav />
        <FeedbackScreenTracker appSlug="wedding" />
      </Suspense>
    </>
  )
}
