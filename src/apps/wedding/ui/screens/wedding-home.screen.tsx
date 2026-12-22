'use client'

import { WeddingHomeDesktop } from '../components/wedding-home-desktop.component'
import { WeddingHomePhone } from '../components/wedding-home-phone.component'
import { useWeddingHome } from '../hooks/use-wedding-home.hook'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'

/**
 * The countdown, and a line for each part of the planner saying where it stands. One hook holds
 * what it shows, above the choice of layout (ADR-0021).
 */
export const WeddingHomeScreen = () => {
  const home = useWeddingHome()
  return useWeddingIsDesktop() ? (
    <WeddingHomeDesktop home={home} />
  ) : (
    <WeddingHomePhone home={home} />
  )
}
