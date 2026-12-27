'use client'

import { alignerChanges } from '../../server/aligner.container'
import { useState, type FormEvent } from 'react'
import { LONG_BREAK_MINUTES } from '../../domain/aligner.constants'
import {
  fromDateAndTime,
  minutesBetween,
  toDateKey,
  toTimeKey,
} from '../../domain/aligner-day.entity'
import { outBreakTimesSchema } from '../../domain/aligner-out-break.entity'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'

/** The break being edited, or a new one with suggested times. */
export type BreakSheetTarget = { id: string | null; startedAt: Date; endedAt: Date }

type AlignerBreakSheetProps = {
  target: BreakSheetTarget | null
  onClose: () => void
}

const field = 'flex min-w-0 flex-1 flex-col gap-1.5 type-caption'

/** Add or correct a time the aligners were out. Everything else in the day counts as worn. */
export const AlignerBreakSheet = ({ target, onClose }: AlignerBreakSheetProps) => {
  const { run } = useAlignerStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target) return
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const startedAt = fromDateAndTime(read('fromDate'), read('fromTime'))
    const endedAt = fromDateAndTime(read('toDate'), read('toTime'))
    if (!startedAt || !endedAt) return setError('Please fill in both dates and times.')

    const parsed = outBreakTimesSchema.safeParse({ startedAt, endedAt })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the times.')
    const isLong = minutesBetween(startedAt, endedAt) > LONG_BREAK_MINUTES
    if (isLong && !window.confirm('This entry is longer than 24 hours. Save it?')) return

    const entry = { id: target.id, times: parsed.data }
    const isSaved = await once(() =>
      run((app) => app.saveOutBreak(entry), 'Saved', alignerChanges.saveOutBreak(entry)),
    )
    if (isSaved) close()
  }

  const remove = async () => {
    if (!target?.id || !window.confirm('Delete this entry?')) return
    const id = target.id
    if (
      await once(() =>
        run((app) => app.deleteOutBreak(id), 'Deleted', alignerChanges.deleteOutBreak(id)),
      )
    ) {
      close()
    }
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={target?.id ? 'Edit time out' : 'Add past entry'}
      description="Time your aligners were out. The rest counts as worn."
    >
      {target && (
        <form key={target.id ?? 'new'} onSubmit={save} className="flex flex-col gap-3">
          <div className="flex gap-3">
            <label className={field}>
              Out from
              <Input name="fromDate" type="date" defaultValue={toDateKey(target.startedAt)} />
            </label>
            <label className={field}>
              Time
              <Input name="fromTime" type="time" defaultValue={toTimeKey(target.startedAt)} />
            </label>
          </div>
          <div className="flex gap-3">
            <label className={field}>
              Back in
              <Input name="toDate" type="date" defaultValue={toDateKey(target.endedAt)} />
            </label>
            <label className={field}>
              Time
              <Input name="toTime" type="time" defaultValue={toTimeKey(target.endedAt)} />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="block" disabled={isBusy}>
            Save entry
          </Button>
          {target.id && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={remove}
            >
              Delete entry
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
