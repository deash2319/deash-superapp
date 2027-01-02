'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { supabaseEnv } from '@/lib/supabase/env'
import { BottomBar } from '@/lib/ui/bottom-bar'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import type { PinsOverview } from '../../server/pins.container'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { PinsStore } from './pins-store.component'

const TABS = [
  { href: '/pins/new', label: 'New' },
  { href: '/pins/settings', label: 'Settings' },
]

/** The bar of words at the bottom, as in the chosen design: no icons, a count beside New. */
export const PinsBar = () => {
  const pathname = usePathname()
  const { data } = usePinsStore()
  const waiting = data.places.filter(({ status }) => status === 'waiting').length
  return (
    <BottomBar as="nav" aria-label="Places" className="flex lg:hidden">
      {TABS.map(({ href, label }) => {
        const count = label === 'New' ? waiting : 0
        return (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? 'page' : undefined}
            aria-label={count > 0 ? `${label}, ${count} waiting` : undefined}
            className="flex h-16 flex-1 items-center justify-center text-[15px] text-muted-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground"
          >
            {label}
            {count > 0 && <sup className="ml-1 text-xs">{count}</sup>}
          </Link>
        )
      })}
    </BottomBar>
  )
}

/**
 * Holds all of Places for every screen (ADR-0015: `initial` is what the layout read on the
 * server). Days, hours and where you are belong to the phone, so screens render in the browser
 * only. Data comes from the database when Supabase is set up, and from made-up places otherwise.
 */
export const PinsShell = ({
  children,
  initial,
}: {
  children: ReactNode
  initial?: PinsOverview | null
}) => {
  const isInBrowser = useIsInBrowser()
  if (!isInBrowser) return <LoadingState />
  return (
    <PinsStore start={supabaseEnv() ? 'database' : 'sample'} initial={initial}>
      <Suspense fallback={<LoadingState />}>
        {children}
        <PinsBar />
        <FeedbackScreenTracker appSlug="pins" />
      </Suspense>
    </PinsStore>
  )
}
