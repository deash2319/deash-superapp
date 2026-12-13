import { EmptyState } from '@/lib/ui/states'

export const MoneyHomeScreen = () => (
  <main className="flex flex-1 flex-col p-4">
    <h1 className="type-title">Money</h1>
    <div className="flex flex-1 flex-col justify-center">
      <EmptyState title="Nothing here yet" />
    </div>
  </main>
)
