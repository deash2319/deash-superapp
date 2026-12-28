'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { bodyWeightDraftSchema } from '../../domain/fitness-body-weight.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FIELD, readNumber, readText } from './fitness-form'

type BodyWeightSheetProps = {
  open: boolean
  today: string
  lastKg: number | null
  onClose: () => void
}

/** A weigh-in. Calorie estimates use the newest one; a second one on a day replaces the first. */
export const BodyWeightSheet = ({ open, today, lastKg, onClose }: BodyWeightSheetProps) => {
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
    const parsed = bodyWeightDraftSchema.safeParse({
      weightKg: readNumber(form, 'weightKg'),
      measuredOn: readText(form, 'measuredOn'),
    })
    if (!parsed.success) return setError('Enter a weight between 20 and 400 kg.')
    if (await once(() => run((app) => app.logBodyWeight(parsed.data), 'Weight saved'))) close()
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => !isOpen && close()}
      title="Log body weight"
      description="Used to estimate the calories you burn."
    >
      <form aria-label="Body weight" onSubmit={save} className="flex flex-col gap-3">
        <div className="flex gap-3">
          <label className={FIELD}>
            Weight (kg)
            <Input
              name="weightKg"
              inputMode="decimal"
              defaultValue={lastKg === null ? '' : String(lastKg)}
            />
          </label>
          <label className={FIELD}>
            Date
            <Input name="measuredOn" type="date" defaultValue={today} />
          </label>
        </div>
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
