'use client'

import { WeddingHomeDesktop } from '../components/wedding-home-desktop.component'
import { WeddingHomePhone } from '../components/wedding-home-phone.component'
import { useWeddingHome } from '../hooks/use-wedding-home.hook'
import { useIsDesktop } from '@/lib/ui/use-is-desktop.hook'

/**
 * The countdown, and a line for each part of the planner saying where it stands. One hook holds
 * what it shows, above the choice of layout (ADR-0021).
 */
export const WeddingHomeScreen = () => {
  const home = useWeddingHome()
  return useIsDesktop() ? <WeddingHomeDesktop home={home} /> : <WeddingHomePhone home={home} />
}
