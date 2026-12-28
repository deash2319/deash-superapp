'use client'

import { useState, type FormEvent } from 'react'
import { toDateKey, toTimeKey } from '../../domain/aligner-day.entity'
import {
  treatmentSettingsSchema,
  type TreatmentSettings,
} from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'

type AlignerSettingsFormProps = {
  initial: TreatmentSettings
  submitLabel: string
  /** The button is off until this is done, so a second tap does not save twice. */
  onSave: (settings: TreatmentSettings) => void | Promise<unknown>
}

const toLocalInput = (date: Date) => `${toDateKey(date)}T${toTimeKey(date)}`

const NUMBER_FIELDS = [
  { name: 'totalTrays', label: 'Total trays', min: 1, step: 1 },
  { name: 'currentTray', label: 'Current tray', min: 1, step: 1 },
  { name: 'daysPerTray', label: 'Days per tray', min: 1, step: 1 },
  { name: 'extraDays', label: 'Extra days on this tray', min: 0, step: 1 },
  { name: 'goalHours', label: 'Daily goal (hours)', min: 1, step: 0.5 },
] as const

/** The treatment's dates and numbers, checked by the same rules the database enforces. */
export const AlignerSettingsForm = ({ initial, submitLabel, onSave }: AlignerSettingsFormProps) => {
  const [error, setError] = useState('')
  const { isBusy, once } = useOneAtATime()

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '')
    const parsed = treatmentSettingsSchema.safeParse({
      startedAt: new Date(text('startedAt')),
      trayStartedAt: new Date(text('trayStartedAt')),
      ...Object.fromEntries(NUMBER_FIELDS.map(({ name }) => [name, Number(text(name))])),
    })
    if (!parsed.success) {
      return setError(parsed.error.issues[0]?.message ?? 'Please check the values.')
    }
    setError('')
    void once(async () => onSave(parsed.data))
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 type-caption">
        Treatment started
        <Input
          name="startedAt"
          type="datetime-local"
          defaultValue={toLocalInput(initial.startedAt)}
        />
      </label>
      <label className="flex flex-col gap-1.5 type-caption">
        This tray started
        <Input
          name="trayStartedAt"
          type="datetime-local"
          defaultValue={toLocalInput(initial.trayStartedAt)}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        {NUMBER_FIELDS.map(({ name, label, min, step }) => (
          <label key={name} className="flex flex-col gap-1.5 type-caption">
            {label}
            <Input
              name={name}
              type="number"
              inputMode="decimal"
              min={min}
              step={step}
              defaultValue={initial[name]}
            />
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="block" disabled={isBusy}>
        {submitLabel}
      </Button>
    </form>
  )
}
