'use client'

import { WeddingVendorsDesktop } from '../components/wedding-vendors-desktop.component'
import { WeddingVendorsPhone } from '../components/wedding-vendors-phone.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingVendors } from '../hooks/use-wedding-vendors.hook'

export { vendorMoneyLine } from '../components/wedding-vendors-phone.component'

/**
 * Everyone we pay, with what they've had and what is next. One hook holds the state, above the
 * choice of layout (ADR-0021). `initialOpen` opens a vendor (or `new`) in the desktop panel, for
 * addresses like `/wedding/vendors/<id>`.
 */
export const WeddingVendorsScreen = ({ initialOpen = null }: { initialOpen?: string | null }) => {
  const vendors = useWeddingVendors()
  return useWeddingIsDesktop() ? (
    <WeddingVendorsDesktop vendors={vendors} initialOpen={initialOpen} />
  ) : (
    <WeddingVendorsPhone vendors={vendors} />
  )
}
