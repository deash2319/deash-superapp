'use client'

import { useRouter } from 'next/navigation'
import { WeddingBackHeader, WeddingMissing } from '../components/wedding-form-parts.component'
import { WeddingTableForm } from '../components/wedding-table-form.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingSeatingScreen } from './wedding-seating.screen'

const BACK = '/wedding/seating'

/**
 * Add a dinner table, or change one: `tableId` null adds. On a laptop the address opens Seating
 * with this form in its side panel instead (ADR-0021, R6).
 */
export const WeddingTableFormScreen = ({ tableId }: { tableId: string | null }) => {
  const router = useRouter()
  const { data } = useWeddingStore()
  const isDesktop = useWeddingIsDesktop()
  if (isDesktop) return <WeddingSeatingScreen initialOpen={tableId ?? 'new'} />

  const table = tableId ? (data.tables.find((each) => each.id === tableId) ?? null) : null
  return (
    <main className="flex flex-1 flex-col">
      <WeddingBackHeader
        kicker="Seating"
        title={tableId ? 'Edit table' : 'Add table'}
        backHref={BACK}
      />
      {tableId && !table ? (
        <WeddingMissing title="That table is gone" backHref={BACK} backLabel="Back to seating" />
      ) : (
        <WeddingTableForm key={table?.id ?? 'new'} table={table} onDone={() => router.push(BACK)} />
      )}
    </main>
  )
}
