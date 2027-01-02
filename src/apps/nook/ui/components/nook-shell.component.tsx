'use client'

import { ChartColumnIcon, LibraryBigIcon, UserRoundIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { supabaseEnv } from '@/lib/supabase/env'
import { AppPage } from '@/lib/ui/app-page'
import { AppTabBar } from '@/lib/ui/app-tab-bar'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import type { NookOverview } from '../../server/nook.container'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { useNookPartner } from '../hooks/use-nook-people.hook'
import { NookLook } from './nook-look.component'
import { NookStore } from './nook-store.component'

const THEIRS = '/nook/theirs'

/**
 * The page and its bottom bar, in the colour of the book being read: yours, or the other
 * person's on their pages. A book's own page sets its own over this.
 */
const Frame = ({ children }: { children: ReactNode }) => {
  const partner = useNookPartner()
  const pathname = usePathname()
  const isTheirs = pathname?.startsWith(THEIRS) ?? false
  const { reading } = useNookLibrary(isTheirs ? (partner?.id ?? 'nobody') : undefined)
  const tabs = [
    { href: '/nook', label: 'Library', Icon: LibraryBigIcon },
    { href: '/nook/stats', label: 'Stats', Icon: ChartColumnIcon },
    { href: THEIRS, label: partner?.name ?? 'Partner', Icon: UserRoundIcon },
  ]
  return (
    <NookLook cover={reading[0]?.cover}>
      <AppPage isPanel className="px-0 pt-0 lg:pb-0 lg:has-data-desktop:max-w-none">
        {children}
      </AppPage>
      <AppTabBar label="Nook" tabs={tabs} className="lg:hidden" />
    </NookLook>
  )
}

/**
 * Holds both libraries for every screen (ADR-0015: `initial` is what the layout read on the
 * server). Days and remembered views are the phone's, so screens render in the browser only. Data
 * comes from the database when Supabase is set up, and from a made-up library otherwise.
 */
export const NookShell = ({
  children,
  initial,
}: {
  children: ReactNode
  initial?: NookOverview | null
}) => {
  const isInBrowser = useIsInBrowser()
  if (!isInBrowser) return <LoadingState />
  return (
    <NookStore start={supabaseEnv() ? 'database' : 'sample'} initial={initial}>
      <Suspense fallback={<LoadingState />}>
        <Frame>{children}</Frame>
        <FeedbackScreenTracker appSlug="nook" />
      </Suspense>
    </NookStore>
  )
}
