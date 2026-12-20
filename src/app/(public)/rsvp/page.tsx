import { connection } from 'next/server'
import { Suspense } from 'react'
import { loadGuestPage, WeddingGuestGateScreen, WeddingGuestHomeScreen } from '@/apps/wedding'
import { LoadingState } from '@/lib/ui/states'

/** The code box, or the guest's own page once their code is in. */
const GuestPage = async () => {
  // Each visit reads the guest's page afresh and records the visit, so wait for a real request.
  // Cache Components rules out `dynamic = 'force-dynamic'` here.
  await connection()
  const page = await loadGuestPage()
  return page ? <WeddingGuestHomeScreen page={page} /> : <WeddingGuestGateScreen />
}

const RsvpPage = () => (
  <Suspense fallback={<LoadingState />}>
    <GuestPage />
  </Suspense>
)

export default RsvpPage
