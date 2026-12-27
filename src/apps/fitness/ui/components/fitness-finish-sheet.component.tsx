'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { fromDayAndTime, toDayKey, toTimeKey } from '../../domain/fitness-day.entity'
import { FIELD, readText } from './fitness-form'

/** A workout left open for a long time, and when it most likely ended. */
export type FinishTarget = { startedAt: Date; likelyEnd: Date; now: Date }

type FinishSheetProps = {
  target: FinishTarget | null
  /** Off while the workout is being saved. */
  isSaving: boolean
  onFinish: (at: Date) => void
  onClose: () => void
}

const MINUTE_MS = 60_000

/**
 * Asks when a workout ended that was left open for hours, starting at its last set, so its length
 * and calories stay true. Closing the sheet leaves the workout open.
 */
export const FinishSheet = ({ target, isSaving, onFinish, onClose }: FinishSheetProps) => {
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target) return
    const form = new FormData(event.currentTarget)
    const picked = fromDayAndTime(readText(form, 'day'), readText(form, 'time'))
    if (!picked) return setError('Fill in the date and time.')
    if (picked > target.now) return setError('That time is still to come.')
    // The fields hold whole minutes, so the minute it started in counts as after the start.
    if (picked.getTime() <= target.startedAt.getTime() - MINUTE_MS)
      return setError('That is before the workout started.')
    setError('')
    onFinish(picked < target.startedAt ? target.startedAt : picked)
  }

  const hours = target
    ? Math.floor((target.now.getTime() - target.startedAt.getTime()) / (60 * MINUTE_MS))
    : 0

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title="When did this workout end?"
      description={`It has been open for ${hours} hours.`}
    >
      {target && (
        <form aria-label="Workout end" onSubmit={save} className="flex flex-col gap-3">
          <div className="flex gap-3">
            <label className={FIELD}>
              Date
              <Input name="day" type="date" defaultValue={toDayKey(target.likelyEnd)} />
            </label>
            <label className={FIELD}>
              Time
              <Input name="time" type="time" defaultValue={toTimeKey(target.likelyEnd)} />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="block" disabled={isSaving}>
            Save this time
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="block"
            disabled={isSaving}
            onClick={() => onFinish(target.now)}
          >
            It ended just now
          </Button>
        </form>
      )}
    </Sheet>
  )
}
