'use client'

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

export const AllAppsLink = () => {
  const isShown = useSyncExternalStore(subscribe, hasHubToReturnTo, () => false)
  if (!isShown) return null

  return (
    <Link href="/" className="flex min-h-11 items-center justify-center type-caption">
      All apps
    </Link>
  )
}
