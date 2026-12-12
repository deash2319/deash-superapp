import { EmptyState } from '@/lib/ui/states'

export const AlignerHomeScreen = () => (
  <main className="flex flex-1 flex-col p-4">
    <h1 className="type-title">Aligner Tracker</h1>
    <div className="flex flex-1 flex-col justify-center">
      <EmptyState title="Nothing here yet" />
    </div>
  </main>
)
