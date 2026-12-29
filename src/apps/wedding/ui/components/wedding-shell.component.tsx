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
import { Suspense, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { supabaseEnv } from '@/lib/supabase/env'
import { AppPage } from '@/lib/ui/app-page'
import { AppTabBar } from '@/lib/ui/app-tab-bar'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import { WEDDING_TABS, type WeddingTabHref } from '../../domain/wedding.constants'
import type { WeddingOverview } from '../../server/wedding.container'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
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

const TABS = WEDDING_TABS.map((tab) => ({ ...tab, Icon: TAB_ICONS[tab.href] }))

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
  const isInBrowser = useIsInBrowser()
  // Wide screens have cards and tables of their own instead of loose rows.
  const isDesktop = useWeddingIsDesktop()
  return (
    <>
      <AppPage isPanel={!isDesktop} className="px-0 pt-0 lg:pb-0 lg:has-data-desktop:max-w-none">
        {isInBrowser ? (
          <WeddingStore start={supabaseEnv() ? 'database' : 'sample'} initial={initial}>
            {children}
          </WeddingStore>
        ) : (
          <LoadingState />
        )}
      </AppPage>
      <AppTabBar label="Wedding Planner" tabs={TABS} className="bg-(--wedding-bar) lg:hidden" />
      <Suspense fallback={null}>
        <FeedbackScreenTracker appSlug="wedding" />
      </Suspense>
    </>
  )
}
