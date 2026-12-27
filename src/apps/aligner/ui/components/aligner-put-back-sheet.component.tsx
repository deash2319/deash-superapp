'use client'

import { alignerChanges } from '../../server/aligner.container'
import { useState, type FormEvent } from 'react'
import {
  formatShortDuration,
  fromDateAndTime,
  minutesBetween,
  toDateKey,
  toTimeKey,
} from '../../domain/aligner-day.entity'
import { outBreakTimesSchema } from '../../domain/aligner-out-break.entity'
import { REMINDER_MAX_MINUTES } from '../../domain/aligner-reminder.entity'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import type { BreakSheetTarget } from './aligner-break-sheet.component'

/**
 * True when a break just ended was long enough to ask when they really went back in. The phone
 * reminders already treat a longer break as a forgotten tap, so this uses the same limit.
 */
export const asksWhenBackIn = ({
  startedAt,
  endedAt,
}: Pick<BreakSheetTarget, 'startedAt' | 'endedAt'>) =>
  minutesBetween(startedAt, endedAt) > REMINDER_MAX_MINUTES

type AlignerPutBackSheetProps = {
  /** The break just ended, with the time saved for it. */
  target: BreakSheetTarget | null
  onClose: () => void
}

const field = 'flex min-w-0 flex-1 flex-col gap-1.5 type-caption'

/**
 * Asks when the aligners went back in after a long break. The time of the tap is already saved,
 * so closing the sheet in any way keeps it.
 */
export const AlignerPutBackSheet = ({ target, onClose }: AlignerPutBackSheetProps) => {
  const { run } = useAlignerStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target?.id) return close()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const endedAt = fromDateAndTime(read('toDate'), read('toTime'))
    if (!endedAt) return setError('Please fill in the date and time.')
    if (endedAt > target.endedAt) return setError('That time is still to come.')

    const parsed = outBreakTimesSchema.safeParse({ startedAt: target.startedAt, endedAt })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the time.')

    const entry = { id: target.id, times: parsed.data }
    const isSaved = await once(() =>
      run((app) => app.saveOutBreak(entry), 'Saved', alignerChanges.saveOutBreak(entry)),
    )
    if (isSaved) close()
  }

  const outFor = target ? formatShortDuration(minutesBetween(target.startedAt, target.endedAt)) : ''

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title="When did you put them back in?"
      description={`They were out for ${outFor}. Pick the time if you forgot to tap.`}
    >
      {target && (
        <form key={target.id ?? 'new'} onSubmit={save} className="flex flex-col gap-3">
          <div className="flex gap-3">
            <label className={field}>
              Date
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
          <Button type="button" size="block" onClick={close}>
            Just now
          </Button>
          <Button type="submit" size="block" variant="secondary" disabled={isBusy}>
            Save this time
          </Button>
        </form>
      )}
    </Sheet>
  )
}
