import { EmptyState } from '@/lib/ui/states'
import { WeddingPageHeader } from '../components/wedding-page-header.component'

export const WeddingVendorsScreen = () => (
  <main className="flex flex-1 flex-col">
    <WeddingPageHeader kicker="Our wedding" title="Vendors" />
    <EmptyState title="Coming soon" message="This part of the planner is being built." />
  </main>
)
