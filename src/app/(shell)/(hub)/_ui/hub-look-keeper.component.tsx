'use client'

import type { HubLook } from '@/lib/hub-prefs/hub-prefs.entity'
import { useKeepHubLook } from '@/lib/hub-prefs/use-hub-look.hook'

/** Takes over the look the server read, and follows the window between laptop and phone width. */
export const HubLookKeeper = ({ saved }: { saved: HubLook | null }) => {
  useKeepHubLook(saved)
  return null
}
