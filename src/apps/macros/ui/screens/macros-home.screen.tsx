import { EmptyState } from '@/lib/ui/states'

export const MacrosHomeScreen = () => (
  <main className="flex flex-1 flex-col p-4">
    <h1 className="type-title">Macros</h1>
    <div className="flex flex-1 flex-col justify-center">
      <EmptyState title="Nothing here yet" />
    </div>
  </main>
)
