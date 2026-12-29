'use client'

import { XIcon } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { Card } from '@/lib/ui/card'
import { Input } from '@/lib/ui/input'
import { cn } from '@/lib/utils'
import { MAX_TABLE_SEATS, TABLE_NAME_MAX_LENGTH } from '../../domain/wedding.constants'
import {
  guestsAt,
  nextTableName,
  seatsFreeLabel,
  tableDraftSchema,
  type Table,
} from '../../domain/wedding-table.entity'
import {
  FIELD_INPUT,
  FIELD_LABEL,
  WeddingFormFooter,
  WeddingRemove,
} from './wedding-form-parts.component'
import { WeddingStepper } from './wedding-stepper.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const BACK = '/wedding/seating'

type TableFormProps = {
  table: Table | null
  /** After a save or a removal: the page goes back to Seating, a panel closes itself. */
  onDone: () => void
  /** Told whenever the form starts or stops having unsaved changes (R7). */
  onDirtyChange?: (isDirty: boolean) => void
  /** `panel` in the desktop side panel (ADR-0021): Save in place, Cancel closes it. */
  placement?: 'page' | 'panel'
}

/** A table's name and seats, who sits there, and the default seats for new tables. */
export const WeddingTableForm = ({
  table,
  onDone,
  onDirtyChange,
  placement = 'page',
}: TableFormProps) => {
  const id = useId()
  const { data, run } = useWeddingStore()
  const { settings } = data
  const [name, setName] = useState(table?.name ?? nextTableName(data.tables))
  const [seats, setSeats] = useState(table?.seats ?? settings.defaultTableSeats)
  const [defaultSeats, setDefaultSeats] = useState(settings.defaultTableSeats)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const seated = table ? guestsAt(table.id, data.guests) : []
  const isDirty =
    name !== (table?.name ?? nextTableName(data.tables)) ||
    seats !== (table?.seats ?? settings.defaultTableSeats) ||
    defaultSeats !== settings.defaultTableSeats
  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = tableDraftSchema.safeParse({ name, seats })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the table.')
    setError(null)
    setIsSaving(true)
    const isSaved = await run(
      async (app) => {
        if (defaultSeats !== settings.defaultTableSeats) {
          const saved = await app.saveSettings({ ...settings, defaultTableSeats: defaultSeats })
          if (!saved.ok) return saved
        }
        return app.saveTable({ id: table?.id ?? null, draft: { name, seats } })
      },
      table ? 'Table saved' : 'Table added',
    )
    setIsSaving(false)
    if (isSaved) onDone()
  }

  const remove = async () => {
    if (!table) return
    if (await run((app) => app.deleteTable(table.id), `${table.name} removed`)) onDone()
  }

  const unseat = (guestId: string) => void run((app) => app.seatGuest({ guestId, tableId: null }))

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className={cn('flex flex-col px-6 pt-2 pb-4', placement === 'panel' && 'px-0 pt-0')}>
        <label htmlFor={`${id}-name`} className={FIELD_LABEL}>
          Table name
        </label>
        <Input
          id={`${id}-name`}
          value={name}
          maxLength={TABLE_NAME_MAX_LENGTH}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
          className={FIELD_INPUT}
        />

        <p className={FIELD_LABEL}>Seats at this table</p>
        <WeddingStepper
          label="Seats at this table"
          value={seats}
          min={1}
          max={MAX_TABLE_SEATS}
          onChange={setSeats}
        />
        {table && (
          <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
            {`${seatsFreeLabel(seated.length, seats)}. If you lower the number, anyone in a removed seat goes back to “Not seated yet”.`}
          </p>
        )}

        {seated.length > 0 && (
          <>
            <p className={FIELD_LABEL}>Seated here</p>
            <ul className="flex flex-wrap gap-2">
              {seated.map((guest) => (
                <li key={guest.id}>
                  <button
                    type="button"
                    aria-label={`Unseat ${guest.name}`}
                    onClick={() => unseat(guest.id)}
                    className="flex min-h-11 items-center gap-1.5 rounded-full bg-secondary pr-3 pl-4 text-sm font-medium"
                  >
                    {guest.name}
                    <XIcon aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <p className={FIELD_LABEL}>For new tables</p>
        <Card className="rounded-2xl border p-3.5">
          <p className="mb-2 text-[13px] font-semibold">Default seats per table</p>
          <WeddingStepper
            label="Default seats per table"
            value={defaultSeats}
            min={1}
            max={MAX_TABLE_SEATS}
            onChange={setDefaultSeats}
          />
          <p className="mt-2 text-[13px] text-muted-foreground">
            Used whenever you add a table. You can still change any table on its own.
          </p>
        </Card>

        {table && (
          <WeddingRemove
            label="Remove this table"
            question={`Remove ${table.name}? Everyone at it goes back to “Not seated yet”.`}
            isConfirming={isConfirmingRemove}
            onAsk={() => setIsConfirmingRemove(true)}
            onKeep={() => setIsConfirmingRemove(false)}
            onRemove={() => void remove()}
          />
        )}
      </div>
      <WeddingFormFooter
        saveLabel="Save table"
        cancelHref={BACK}
        error={error}
        isSaving={isSaving}
        placement={placement}
        onCancel={onDone}
      />
    </form>
  )
}
