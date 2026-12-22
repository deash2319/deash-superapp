'use client'

import { WeddingGuestsDesktop } from '../components/wedding-guests-desktop.component'
import { WeddingGuestsPhone } from '../components/wedding-guests-phone.component'
import { useWeddingGuestList } from '../hooks/use-wedding-guest-list.hook'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'

/**
 * Everyone on the list by group, with what they are invited to and how they answered. One hook
 * holds the state, above the choice of layout (ADR-0021). `initialOpen` opens a group's form (or
 * `new`) in the desktop panel, for addresses like `/wedding/guests/<id>`.
 */
export const WeddingGuestsScreen = ({ initialOpen = null }: { initialOpen?: string | null }) => {
  const list = useWeddingGuestList()
  return useWeddingIsDesktop() ? (
    <WeddingGuestsDesktop list={list} initialOpen={initialOpen} />
  ) : (
    <WeddingGuestsPhone list={list} />
  )
}
