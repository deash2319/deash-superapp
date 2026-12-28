'use client'

import { useRouter } from 'next/navigation'
import { WeddingBackHeader, WeddingMissing } from '../components/wedding-form-parts.component'
import { WeddingVendorForm } from '../components/wedding-vendor-form.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingVendorsScreen } from './wedding-vendors.screen'

const BACK = '/wedding/vendors'

/** Add a vendor, or change one and see their payments: `vendorId` null adds. On a laptop the
 * address opens the list with this form in its side panel instead (ADR-0021, R6).
 */
export const WeddingVendorFormScreen = ({ vendorId }: { vendorId: string | null }) => {
  const router = useRouter()
  const { data } = useWeddingStore()
  const isDesktop = useWeddingIsDesktop()
  if (isDesktop) return <WeddingVendorsScreen initialOpen={vendorId ?? 'new'} />

  const vendor = vendorId ? (data.vendors.find((each) => each.id === vendorId) ?? null) : null
  return (
    <main className="flex flex-1 flex-col">
      <WeddingBackHeader
        kicker="Vendors"
        title={vendorId ? 'Edit vendor' : 'Add vendor'}
        backHref={BACK}
      />
      {vendorId && !vendor ? (
        <WeddingMissing title="That vendor is gone" backHref={BACK} backLabel="Back to vendors" />
      ) : (
        <WeddingVendorForm
          key={vendor?.id ?? 'new'}
          vendor={vendor}
          onDone={() => router.push(BACK)}
        />
      )}
    </main>
  )
}
