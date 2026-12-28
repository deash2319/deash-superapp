'use client'

import { PencilIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { guestsAt, seatsLabel } from '../../domain/wedding-table.entity'
import type { WeddingSeating } from '../hooks/use-wedding-seating.hook'
import { useWeddingSidePanel } from '../hooks/use-wedding-side-panel.hook'
import { WeddingAddButton } from './wedding-add-button.component'
import { WeddingMissing } from './wedding-form-parts.component'
import { WeddingSidePanel } from './wedding-side-panel.component'
import { WeddingTableForm } from './wedding-table-form.component'

const BACK = '/wedding/seating'

const FOCUS = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/**
 * Seating on a laptop (ADR-0021): who isn't seated yet on the left, the tables as cards with one
 * name per line, and a table's form in a panel when its pencil is clicked. Pick a name, and every
 * table with room offers "Seat … here"; picking the name again, or Escape, cancels.
 */
export const WeddingSeatingDesktop = ({
  seating: state,
  initialOpen = null,
}: {
  seating: WeddingSeating
  initialOpen?: string | null
}) => {
  const router = useRouter()
  const { data, seating: picked, setSeating, counts, unseated, seat } = state
  const panel = useWeddingSidePanel({
    initialOpen,
    onClosed: initialOpen ? () => router.replace(BACK) : undefined,
  })
  const openTable =
    panel.openKey && panel.openKey !== 'new'
      ? (data.tables.find((table) => table.id === panel.openKey) ?? null)
      : null

  useEffect(() => {
    if (!picked) return
    const cancel = (event: KeyboardEvent) => event.key === 'Escape' && setSeating(null)
    document.addEventListener('keydown', cancel)
    return () => document.removeEventListener('keydown', cancel)
  }, [picked, setSeating])

  const seatHere = async (tableId: string, tableName: string) => {
    if (!picked) return
    if (await seat(picked, tableId, tableName)) setSeating(null)
  }

  const totals = [
    { value: counts.seated, label: 'seated' },
    { value: counts.toSeat, label: 'to seat' },
    { value: counts.tables, label: 'tables' },
  ]

  return (
    <main
      data-desktop
      className="flex flex-1 flex-col gap-5 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8"
    >
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4">
        <h1 className="wedding-display text-[40px] leading-none font-semibold">Seating</h1>
        <dl aria-label="Seating totals" className="flex gap-7">
          {totals.map(({ value, label }) => (
            <div key={label} className="flex flex-row-reverse items-baseline gap-1.5">
              <dt className="text-[13px] text-muted-foreground">{label}</dt>
              <dd className="wedding-display text-[26px] leading-none font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <WeddingAddButton onClick={() => panel.pick('new')} className="ml-auto">
          + Add table
        </WeddingAddButton>
      </header>

      <div className="flex items-start gap-6">
        <section aria-labelledby="not-seated-desktop" className="flex w-50 shrink-0 flex-col gap-2">
          <h2 id="not-seated-desktop" className="wedding-display text-[23px] font-semibold">
            {`Not seated yet · ${unseated.length}`}
          </h2>
          {unseated.map((guest) => (
            <button
              key={guest.id}
              type="button"
              aria-pressed={picked?.id === guest.id}
              onClick={() => setSeating(picked?.id === guest.id ? null : guest)}
              className={cn(
                FOCUS,
                'min-h-10.5 w-full rounded-[11px] border border-dashed border-primary px-3.5 text-left text-sm font-semibold aria-pressed:border-solid aria-pressed:bg-primary aria-pressed:text-primary-foreground',
              )}
            >
              {guest.name}
            </button>
          ))}
          <p className="mt-1 text-[13px] text-muted-foreground">
            {picked
              ? `Pick a table for ${picked.name}.`
              : unseated.length > 0
                ? 'Click a name, then a table.'
                : 'Everyone has a seat.'}
          </p>
        </section>

        <div className="min-w-0 flex-1">
          {data.tables.length === 0 ? (
            <EmptyState title="No tables yet" message="Add a table to start seating guests." />
          ) : (
            <ul
              aria-label="Tables"
              className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4"
            >
              {data.tables.map((table) => {
                const seated = guestsAt(table.id, data.guests)
                const isFull = seated.length >= table.seats
                return (
                  <li
                    key={table.id}
                    className={cn(
                      'flex min-h-56 flex-col gap-3 rounded-[14px] border border-input bg-card p-4',
                      panel.openKey === table.id && 'border-primary',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="wedding-display text-[22px] leading-tight font-semibold">
                          {table.name}
                        </h2>
                        <p className="mt-0.5 text-[13px] text-muted-foreground">
                          {seatsLabel(seated.length, table.seats)}
                        </p>
                      </div>
                      <button
                        id={`table-edit-${table.id}`}
                        type="button"
                        aria-label={`Edit ${table.name}`}
                        aria-expanded={panel.openKey === table.id}
                        onClick={() => panel.pick(table.id, `table-edit-${table.id}`)}
                        className={cn(
                          FOCUS,
                          'grid size-9 shrink-0 place-items-center rounded-md text-primary',
                        )}
                      >
                        <PencilIcon aria-hidden className="size-4.5" />
                      </button>
                    </div>
                    <ul className="flex flex-1 flex-col gap-1 text-sm">
                      {seated.length > 0 ? (
                        seated.map((guest) => <li key={guest.id}>{guest.name}</li>)
                      ) : (
                        <li className="text-muted-foreground">No one yet</li>
                      )}
                    </ul>
                    {picked &&
                      (isFull ? (
                        <p className="text-[13px] font-semibold text-muted-foreground">Full</p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void seatHere(table.id, table.name)}
                          className={cn(
                            FOCUS,
                            'h-9 self-start rounded-full border border-primary px-3.5 text-[13px] font-semibold text-(--wedding-link)',
                          )}
                        >
                          {`Seat ${picked.name} here`}
                        </button>
                      ))}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {panel.openKey !== null && (
          <WeddingSidePanel
            title={panel.openKey === 'new' ? 'Add table' : 'Edit table'}
            focusKey={panel.openKey}
            onClose={panel.close}
            askingAbout={panel.isAsking ? (openTable?.name ?? 'the new table') : null}
            onKeepEditing={panel.keepEditing}
            onDiscard={() => panel.discard()}
            className="w-[21rem] shrink-0"
          >
            {panel.openKey !== 'new' && !openTable ? (
              <WeddingMissing
                title="That table is gone"
                backHref={BACK}
                backLabel="Back to seating"
              />
            ) : (
              <WeddingTableForm
                key={panel.openKey}
                table={openTable}
                onDone={panel.close}
                onDirtyChange={panel.setIsDirty}
                placement="panel"
              />
            )}
          </WeddingSidePanel>
        )}
      </div>
    </main>
  )
}
