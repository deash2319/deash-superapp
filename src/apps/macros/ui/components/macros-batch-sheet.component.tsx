'use client'

import { ImagesIcon, RotateCcwIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { EATEN_PERCENT, MEAL_LABELS, MEALS, type Meal } from '../../domain/macros.constants'
import { addDaysToKey, formatDayTitle, type DateKey } from '../../domain/macros-day.entity'
import { BATCH_PHOTOS_MAX } from '../../domain/macros-photo-batch.entity'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosPhotoBatch, type BatchRow } from '../hooks/use-macros-photo-batch.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEntryForm } from './macros-entry-form.component'
import { DAYS_LOADED } from './macros-store.component'

const kcal = (value: number) => value.toLocaleString('en-SG')

const STATUS_COPY: Record<'waiting' | 'counting', string> = {
  waiting: 'Waiting its turn…',
  counting: 'Counting…',
}

type BatchSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The day a photo goes on when it doesn't say when it was taken. */
  dateKey: DateKey
  /** Photos picked on the log sheet; counting starts as soon as this sheet has them. */
  photos?: File[]
}

/**
 * Several meal photos at once (feedback of 21 Dec), picked on the log sheet: the AI counts each and fills in its name, meal and numbers, More opens one to change it, and Save all
 * logs the ready ones. Logging one photo stays on the usual sheet.
 */
export const MacrosBatchSheet = ({ open, onOpenChange, dateKey, photos }: BatchSheetProps) => {
  const { run } = useMacrosStore()
  const today = useMacrosToday()
  const oldest = addDaysToKey(today, -(DAYS_LOADED - 1))
  const batch = useMacrosPhotoBatch({ openedFor: dateKey, today, oldest })
  const library = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<string | null>(null)
  // Remembered, so the same pick is never counted twice.
  const added = useRef<File[] | undefined>(undefined)
  const { add } = batch
  useEffect(() => {
    if (!photos?.length || added.current === photos) return
    added.current = photos
    add(photos)
  }, [photos, add])
  const [isSaving, setIsSaving] = useState(false)

  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) {
      batch.clear()
      setEditing(null)
    }
  }

  const changeMeal = (row: BatchRow, meal: Meal) => {
    if (row.values) batch.edit(row.key, { ...row.values, meal })
  }

  const saveAll = async () => {
    const ready = batch.ready
    const total = batch.rows.length
    setIsSaving(true)
    let saved = 0
    for (const [index, row] of ready.entries()) {
      const { values, eatenOn, eatenAt } = row
      if (!values || !eatenOn || !eatenAt) continue
      const isLast = index === ready.length - 1
      const ok = await run(
        (app) =>
          app.saveFoodEntry({
            id: null,
            draft: {
              eatenPercent: EATEN_PERCENT.max,
              estimateSource: 'ai',
              aiConfidence: row.confidence,
              eatenOn,
              eatenAt,
              meal: values.meal,
              name: values.name,
              nutrition: values.nutrition,
              note: values.note || null,
              photoPath: null,
              parts: row.parts,
            },
            photo: batch.thumbnail(row.key),
          }),
        isLast ? `Logged ${saved + 1} ${saved === 0 ? 'meal' : 'meals'}` : undefined,
      )
      // A failed save says why and stops, so the rest stay on the sheet to try again.
      if (!ok) break
      batch.remove(row.key)
      saved += 1
    }
    setIsSaving(false)
    // Everything was ready and saved: nothing is left to check.
    if (saved === ready.length && saved === total) close(false)
  }

  const picker = (
    <PhotoFileInput
      ref={library}
      label="Meal photos from your photos"
      onPick={() => {}}
      onPickMany={batch.add}
    />
  )

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title="Check your meals"
      description={`The AI counts each photo. Check them, then save them all. Up to ${BATCH_PHOTOS_MAX} at a time.`}
    >
      {picker}
      {batch.rows.length === 0 ? (
        <Button size="block" onClick={() => library.current?.click()}>
          <ImagesIcon aria-hidden />
          Choose photos
        </Button>
      ) : (
        <ul aria-label="Photos to log" className="flex flex-col gap-3">
          {batch.rows.map((row) => (
            <Card as="li" key={row.key} className="flex flex-col gap-3 border p-3">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local blob preview */}
                <img
                  src={row.preview}
                  alt=""
                  className="size-14 shrink-0 rounded-md object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {row.values ? (
                    <>
                      <p className="truncate font-semibold">{row.values.name}</p>
                      <p className="type-caption tabular-nums">
                        {kcal(row.values.nutrition.calories)} kcal
                        {row.eatenOn && row.eatenOn !== today
                          ? ` · ${formatDayTitle(row.eatenOn, today)}`
                          : ''}
                      </p>
                    </>
                  ) : row.status === 'failed' ? (
                    <p role="alert" className="text-sm text-destructive">
                      {row.error}
                    </p>
                  ) : (
                    <p role="status" className="type-caption">
                      {STATUS_COPY[row.status as 'waiting' | 'counting']}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${row.values?.name ?? 'photo'}`}
                  onClick={() => batch.remove(row.key)}
                >
                  <XIcon />
                </Button>
              </div>
              {row.status === 'failed' && (
                <Button variant="secondary" onClick={() => batch.retry(row)}>
                  <RotateCcwIcon aria-hidden />
                  Try again
                </Button>
              )}
              {row.values && editing !== row.key && (
                <div className="flex gap-2">
                  <Select
                    aria-label={`Meal for ${row.values.name}`}
                    value={row.values.meal}
                    onChange={(event) => changeMeal(row, event.target.value as Meal)}
                    className="h-11 flex-1"
                  >
                    {MEALS.map((meal) => (
                      <option key={meal} value={meal}>
                        {MEAL_LABELS[meal]}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="secondary"
                    aria-label={`More about ${row.values.name}`}
                    onClick={() => setEditing(row.key)}
                  >
                    More
                  </Button>
                </div>
              )}
              {row.values && editing === row.key && (
                <MacrosEntryForm
                  initial={row.values}
                  submitLabel="Done"
                  onSubmit={(values) => {
                    batch.edit(row.key, values)
                    setEditing(null)
                  }}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="block"
                    onClick={() => setEditing(null)}
                  >
                    Back
                  </Button>
                </MacrosEntryForm>
              )}
            </Card>
          ))}
        </ul>
      )}
      {batch.skipped > 0 && (
        <p className="type-caption">
          {batch.skipped} left out: {BATCH_PHOTOS_MAX} photos at a time.
        </p>
      )}
      {batch.rows.length > 0 && (
        <div className="flex flex-col gap-2">
          <Button
            size="block"
            disabled={batch.ready.length === 0 || batch.isBusy || isSaving}
            onClick={() => void saveAll()}
          >
            {isSaving
              ? 'Saving…'
              : `Save all${batch.ready.length > 0 ? ` (${batch.ready.length})` : ''}`}
          </Button>
          <Button
            variant="ghost"
            size="block"
            disabled={batch.isFull || isSaving}
            onClick={() => library.current?.click()}
          >
            <ImagesIcon aria-hidden />
            Add more photos
          </Button>
        </div>
      )}
    </Sheet>
  )
}
