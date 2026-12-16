'use client'

import { RepeatIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { mealForTime, type FoodEntry } from '../../domain/macros-food-entry.entity'
import { toDateKey } from '../../domain/macros-day.entity'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEntryForm, type EntryFormValues } from './macros-entry-form.component'

type EntrySheetProps = { entry: FoodEntry | null; onClose: () => void }

/**
 * One logged food: its photo, the numbers to change, Log again (now, with the same numbers and
 * photo, for a meal eaten often) and Delete, which can be undone from the toast.
 */
export const MacrosEntrySheet = ({ entry, onClose }: EntrySheetProps) => {
  const { run } = useMacrosStore()

  const logAgain = async () => {
    if (!entry) return
    const now = new Date()
    const { name, nutrition, note, eatenPercent, estimateSource, aiConfidence, photoPath } = entry
    const saved = await run(
      (app) =>
        app.saveFoodEntry({
          id: null,
          draft: {
            eatenOn: toDateKey(now),
            eatenAt: now,
            meal: mealForTime(now),
            name,
            nutrition,
            note,
            eatenPercent,
            estimateSource,
            aiConfidence,
            photoPath,
          },
        }),
      `Logged ${name} again today`,
    )
    if (saved) onClose()
  }

  const save = async (values: EntryFormValues) => {
    if (!entry) return
    const { eatenOn, eatenAt, eatenPercent, estimateSource, aiConfidence, photoPath } = entry
    const draft = { eatenOn, eatenAt, eatenPercent, estimateSource, aiConfidence, photoPath }
    const saved = await run(
      (app) =>
        app.saveFoodEntry({
          id: entry.id,
          draft: { ...draft, ...values, note: values.note || null },
        }),
      'Saved',
    )
    if (saved) onClose()
  }

  const remove = async () => {
    if (!entry) return
    const deleted = await run((app) => app.deleteFoodEntry(entry.id))
    if (!deleted) return
    onClose()
    toast(`Deleted ${entry.name}`, {
      action: {
        label: 'Undo',
        onClick: () => void run((app) => app.restoreFoodEntry(entry.id), 'Put back'),
      },
    })
  }

  return (
    <Sheet
      open={entry !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Edit food"
      description={
        entry?.estimateSource === 'ai' ? 'These numbers started as an AI estimate.' : undefined
      }
    >
      {entry?.photoUrl && (
        // A signed Supabase address; next/image would need its host set up for thumbnails.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.photoUrl}
          alt={`Photo of ${entry.name}`}
          className="aspect-square w-32 self-center rounded-lg object-cover"
        />
      )}
      {entry && (
        <MacrosEntryForm
          key={entry.id}
          initial={{
            name: entry.name,
            meal: entry.meal,
            nutrition: entry.nutrition,
            note: entry.note ?? '',
          }}
          submitLabel="Save"
          onSubmit={(values) => void save(values)}
        >
          <Button type="button" variant="secondary" size="block" onClick={() => void logAgain()}>
            <RepeatIcon aria-hidden />
            Log again today
          </Button>
          <Button type="button" variant="destructive" size="block" onClick={() => void remove()}>
            <Trash2Icon aria-hidden />
            Delete
          </Button>
        </MacrosEntryForm>
      )}
    </Sheet>
  )
}
