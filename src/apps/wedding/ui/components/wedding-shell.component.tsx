'use client'

import {
  BriefcaseIcon,
  CircleCheckIcon,
  HouseIcon,
  UsersIcon,
  UtensilsIcon,
  WalletIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { supabaseEnv } from '@/lib/supabase/env'
import { LoadingState } from '@/lib/ui/states'
import type { WeddingOverview } from '../../server/wedding.container'
import { WeddingStore } from './wedding-store.component'

/** The six main screens, in the order of the design's tab bar. Settings sits behind Home's gear. */
export const WEDDING_TABS = [
  { href: '/wedding', label: 'Home', Icon: HouseIcon },
  { href: '/wedding/guests', label: 'Guests', Icon: UsersIcon },
  { href: '/wedding/seating', label: 'Seating', Icon: UtensilsIcon },
  { href: '/wedding/expenses', label: 'Expenses', Icon: WalletIcon },
  { href: '/wedding/vendors', label: 'Vendors', Icon: BriefcaseIcon },
  { href: '/wedding/todo', label: 'To-do', Icon: CircleCheckIcon },
] as const

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

const isCurrent = (pathname: string, href: string) =>
  href === '/wedding' ? pathname === href : pathname.startsWith(href)

const WeddingNav = ({ pathname }: { pathname: string | null }) => (
  <nav
    aria-label="Wedding Planner"
    className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-lg border-t bg-(--wedding-bar) pb-[env(safe-area-inset-bottom)]"
  >
    {WEDDING_TABS.map(({ href, label, Icon }) => (
      <Link
        key={href}
        href={href}
        aria-current={pathname && isCurrent(pathname, href) ? 'page' : undefined}
        className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-(--wedding-link)"
      >
        <Icon aria-hidden className="size-5" />
        {label}
      </Link>
    ))}
  </nav>
)

/** Reads the address, which a page with a guest's id only knows when it is opened. */
const CurrentNav = () => <WeddingNav pathname={usePathname()} />

/**
 * Every screen of the app, with the six-tab bar at the bottom like Aligner Tracker's. Countdowns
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
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col pb-[calc(6rem+env(safe-area-inset-bottom))]">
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
