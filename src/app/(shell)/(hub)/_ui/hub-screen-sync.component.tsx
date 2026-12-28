'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import type { HubScreen } from '@/lib/hub-prefs/hub-prefs.entity'
import { markCustomHome, storeHubScreen } from '@/lib/hub-prefs/hub-screen-browser'
import { useIsLaptop } from '@/lib/hub-prefs/use-hub-look.hook'
import { useToday } from '@/lib/ui/use-today.hook'

/** Coming back to a page read longer ago than this reads it again. */
const STALE_MS = 60_000

type HubScreenSyncProps = {
  /** The screen the server drew the page for. */
  screen: HubScreen
  isCustom: boolean
}

/**
 * Keeps the home page true to where and when it is shown: asks for the other screen's widgets when
 * the window crosses 1024 px (or the first visit guessed wrong), and reads the numbers again on a
 * new day or on coming back to the page, since an installed app stays open for days.
 */
export const HubScreenSync = ({ screen, isCustom }: HubScreenSyncProps) => {
  const router = useRouter()
  const shown: HubScreen = useIsLaptop() ? 'laptop' : 'phone'
  const day = useToday().toDateString()
  const readOn = useRef(day)
  const readAt = useRef(0)

  useEffect(() => {
    if (shown === screen) {
      markCustomHome(screen, isCustom)
      return
    }
    storeHubScreen(shown)
    router.refresh()
  }, [shown, screen, isCustom, router])

  useEffect(() => {
    if (readOn.current === day) return
    readOn.current = day
    router.refresh()
  }, [day, router])

  useEffect(() => {
    readAt.current = Date.now()
    const readAgain = () => {
      if (document.visibilityState !== 'visible' || Date.now() - readAt.current < STALE_MS) return
      readAt.current = Date.now()
      router.refresh()
    }
    document.addEventListener('visibilitychange', readAgain)
    return () => document.removeEventListener('visibilitychange', readAgain)
  }, [router])

  return null
}
