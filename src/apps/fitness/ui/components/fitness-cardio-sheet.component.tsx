'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { cardioInputSchema } from '../../domain/fitness-workout.entity'
import { CARDIO_ACTIVITIES, CARDIO_ACTIVITY_KEYS } from '../../domain/fitness.constants'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FIELD, readNumber, readText } from './fitness-form'

type CardioSheetProps = { open: boolean; onClose: () => void }

/** Log a run, ride or other cardio done just now. Calories come from body weight and pace. */
export const CardioSheet = ({ open, onClose }: CardioSheetProps) => {
  const { run } = useFitnessStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const minutes = readNumber(form, 'minutes')
    const km = readNumber(form, 'km')
    const parsed = cardioInputSchema.safeParse({
      activity: readText(form, 'activity'),
      durationSeconds: minutes === null ? 0 : Math.round(minutes * 60),
      distanceMeters: km === null ? null : Math.round(km * 1000),
      avgHeartRate: readNumber(form, 'heartRate'),
      note: readText(form, 'note'),
    })
    if (!parsed.success) return setError('Enter at least one minute, and check the other numbers.')
    const label = CARDIO_ACTIVITIES[parsed.data.activity].label
    if (await once(() => run((app) => app.logCardio(parsed.data), `${label} logged`))) close()
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => !isOpen && close()}
      title="Log cardio"
      description="Calories are worked out from your body weight; you can change them later."
    >
      <form aria-label="Cardio" onSubmit={save} className="flex flex-col gap-3">
        <label className={FIELD}>
          Activity
          <Select name="activity" defaultValue="run" className="h-11">
            {CARDIO_ACTIVITY_KEYS.map((key) => (
              <option key={key} value={key}>
                {CARDIO_ACTIVITIES[key].label}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex gap-3">
          <label className={FIELD}>
            Minutes
            <Input name="minutes" inputMode="decimal" required />
          </label>
          <label className={FIELD}>
            Distance (km)
            <Input name="km" inputMode="decimal" placeholder="Optional" />
          </label>
        </div>
        <label className={FIELD}>
          Average heart rate
          <Input name="heartRate" inputMode="numeric" placeholder="Optional" />
        </label>
        <label className={FIELD}>
          Note
          <Input name="note" maxLength={200} placeholder="Optional" />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="block" disabled={isBusy}>
          Save
        </Button>
      </form>
    </Sheet>
  )
}
