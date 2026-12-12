'use client'

import { Trash2Icon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEntryForm, type EntryFormValues } from './macros-entry-form.component'

type EntrySheetProps = { entry: FoodEntry | null; onClose: () => void }

/** Change or delete one logged food; a delete can be undone from the toast. */
export const MacrosEntrySheet = ({ entry, onClose }: EntrySheetProps) => {
  const { run } = useMacrosStore()

  const save = async (values: EntryFormValues) => {
    if (!entry) return
    const { eatenOn, eatenAt, portion, estimateSource, aiConfidence } = entry
    const draft = { eatenOn, eatenAt, portion, estimateSource, aiConfidence }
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
          <Button type="button" variant="destructive" size="block" onClick={() => void remove()}>
            <Trash2Icon aria-hidden />
            Delete
          </Button>
        </MacrosEntryForm>
      )}
    </Sheet>
  )
}
