'use client'

import { WeddingSeatingDesktop } from '../components/wedding-seating-desktop.component'
import { WeddingSeatingPhone } from '../components/wedding-seating-phone.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingSeating } from '../hooks/use-wedding-seating.hook'

/**
 * Dinner tables with who sits where, and the guests still to seat. One hook holds the state,
 * above the choice of layout (ADR-0021). `initialOpen` opens a table's form (or `new`) in the
 * desktop panel, for addresses like `/wedding/seating/<id>`.
 */
export const WeddingSeatingScreen = ({ initialOpen = null }: { initialOpen?: string | null }) => {
  const seating = useWeddingSeating()
  return useWeddingIsDesktop() ? (
    <WeddingSeatingDesktop seating={seating} initialOpen={initialOpen} />
  ) : (
    <WeddingSeatingPhone seating={seating} />
  )
}
