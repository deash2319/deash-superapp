import { Suspense } from 'react'
import { WeddingVendorFormScreen } from '@/apps/wedding'

type Params = PageProps<'/wedding/vendors/[vendorId]'>['params']

const VendorForm = async ({ params }: { params: Params }) => {
  const { vendorId } = await params
  return <WeddingVendorFormScreen vendorId={vendorId} />
}

/** The id is only known when the page is opened, so the form waits for it. */
const WeddingVendorPage = ({ params }: PageProps<'/wedding/vendors/[vendorId]'>) => (
  <Suspense>
    <VendorForm params={params} />
  </Suspense>
)

export default WeddingVendorPage
