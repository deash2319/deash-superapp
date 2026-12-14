import { Suspense } from 'react'
import { WeddingGuestFormScreen } from '@/apps/wedding'

type Params = PageProps<'/wedding/guests/[inviteId]'>['params']

const GuestForm = async ({ params }: { params: Params }) => {
  const { inviteId } = await params
  return <WeddingGuestFormScreen inviteId={inviteId} />
}

/** The id is only known when the page is opened, so the form waits for it. */
const WeddingGuestPage = ({ params }: PageProps<'/wedding/guests/[inviteId]'>) => (
  <Suspense>
    <GuestForm params={params} />
  </Suspense>
)

export default WeddingGuestPage
