'use client'

import { useId, useState, type FormEvent } from 'react'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { ThemeEntry } from '@/lib/theme/theme-entry'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { caloriesFromMacros } from '../../domain/macros-nutrition.entity'
import { targetsSchema } from '../../domain/macros-target.entity'
import { useMacrosStore } from '../hooks/use-macros-store.hook'

const FIELDS = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'proteinG', label: 'Protein', unit: 'g' },
  { key: 'carbsG', label: 'Carbs', unit: 'g' },
  { key: 'fatG', label: 'Fat', unit: 'g' },
] as const

type Key = (typeof FIELDS)[number]['key']

// The bottom-bar screens a feedback note can be about.
const FEEDBACK_SCREENS = [
  { path: '/macros', label: 'Today' },
  { path: '/macros/week', label: 'Week' },
  { path: '/macros/photos', label: 'Photos' },
  { path: '/macros/settings', label: 'Settings' },
] as const

/** Daily targets, feedback, and, on sample data only, a way to start the sample again. */
export const MacrosSettingsScreen = () => {
  const id = useId()
  const { data, run, restart } = useMacrosStore()
  const [values, setValues] = useState<Record<Key, string>>(() => ({
    calories: String(data.targets.calories),
    proteinG: String(data.targets.proteinG),
    carbsG: String(data.targets.carbsG),
    fatG: String(data.targets.fatG),
  }))
  const [error, setError] = useState<string | null>(null)

  const numbers = {
    calories: Number(values.calories || 0),
    proteinG: Number(values.proteinG || 0),
    carbsG: Number(values.carbsG || 0),
    fatG: Number(values.fatG || 0),
  }
  const fromMacros = caloriesFromMacros(numbers)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = targetsSchema.safeParse(numbers)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the numbers.')
      return
    }
    setError(null)
    await run((app) => app.saveTargets(parsed.data), 'Targets saved')
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <h1 className="type-title">Settings</h1>

      <form onSubmit={(event) => void save(event)} noValidate className="flex flex-col gap-4">
        <h2 className="type-heading">Daily targets</h2>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(({ key, label, unit }) => (
            <label key={key} htmlFor={`${id}-${key}`} className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">
                {label} <span className="font-normal text-muted-foreground">({unit})</span>
              </span>
              <Input
                id={`${id}-${key}`}
                type="number"
                inputMode="numeric"
                min="0"
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              />
            </label>
          ))}
        </div>
        <p className="type-caption">
          These macros add up to about {fromMacros.toLocaleString('en-SG')} kcal.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="block">
          Save targets
        </Button>
      </form>

      <ThemeEntry />

      <FeedbackEntry appSlug="macros" screens={FEEDBACK_SCREENS} />

      {restart && (
        <section className="flex flex-col gap-3">
          <h2 className="type-heading">Sample data</h2>
          <p className="type-caption">
            The app is running on made-up meals because no database is set up here. Nothing here is
            saved.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => restart('sample')}>
              Reset sample
            </Button>
            <Button variant="secondary" onClick={() => restart('empty')}>
              Start empty
            </Button>
          </div>
        </section>
      )}
    </main>
  )
}
