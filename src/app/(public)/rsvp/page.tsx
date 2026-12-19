import { loadGuestPage, WeddingGuestGateScreen, WeddingGuestHomeScreen } from '@/apps/wedding'

// Each visit reads the guest's page afresh and records the visit.
export const dynamic = 'force-dynamic'

/** The code box, or the guest's own page once their code is in. */
const RsvpPage = async () => {
  const page = await loadGuestPage()
  return page ? <WeddingGuestHomeScreen page={page} /> : <WeddingGuestGateScreen />
}

export default RsvpPage
