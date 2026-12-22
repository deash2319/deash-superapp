'use client'

import { HouseIcon } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useSyncExternalStore } from 'react'

const VISITED_HUB = 'visited-hub'

/** Placed on the hub, so apps opened afterwards know there is somewhere to go back to. */
export const HubVisitMarker = () => {
  useEffect(() => sessionStorage.setItem(VISITED_HUB, 'yes'), [])
  return null
}

// An app opened from its own home-screen icon is a standalone window that never saw the hub.
const hasHubToReturnTo = () =>
  !window.matchMedia?.('(display-mode: standalone)').matches ||
  sessionStorage.getItem(VISITED_HUB) !== null

const subscribe = () => () => {}

/**
 * Back to Our Hub from anywhere in an app, without scrolling (feedback, Dec 2026): a small tab
 * fixed to the left edge. It sits on the side, not in a bottom corner, because apps keep their
 * own bottom actions there (Snap a meal, the rest timer). Hidden in an app opened from its own
 * icon that never saw the hub, since there is nothing to go back to. From 1024 px the shared
 * sidebar replaces it (ADR-0021).
 */
export const AllAppsLink = () => {
  const isShown = useSyncExternalStore(subscribe, hasHubToReturnTo, () => false)
  if (!isShown) return null

  return (
    <Link
      href="/"
      aria-label="All apps"
      className="fixed bottom-[calc(9rem+env(safe-area-inset-bottom))] left-0 z-20 flex lg:hidden size-11 items-center justify-center rounded-r-full border border-l-0 bg-card text-card-foreground shadow-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-80"
    >
      <HouseIcon aria-hidden className="size-5" />
    </Link>
  )
}
