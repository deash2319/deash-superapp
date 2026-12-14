import { EmptyState } from '@/lib/ui/states'
import { WeddingPageHeader } from '../components/wedding-page-header.component'

export const WeddingTodoScreen = () => (
  <main className="flex flex-1 flex-col">
    <WeddingPageHeader kicker="Our wedding" title="To-do" />
    <EmptyState title="Coming soon" message="This part of the planner is being built." />
  </main>
)
