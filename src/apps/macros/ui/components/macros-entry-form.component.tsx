'use client'

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { FOOD_NAME_MAX_LENGTH, MEAL_LABELS, MEALS, type Meal } from '../../domain/macros.constants'
import {
  caloriesFromMacros,
  nutritionSchema,
  type Nutrition,
} from '../../domain/macros-nutrition.entity'

/** What the form edits; the sheet adds the day, time and where the numbers came from. */
export type EntryFormValues = { name: string; meal: Meal; nutrition: Nutrition; note: string }

type Field = 'calories' | 'proteinG' | 'carbsG' | 'fatG'

const FIELDS: { key: Field; label: string; unit: string; step: string }[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal', step: '1' },
  { key: 'proteinG', label: 'Protein', unit: 'g', step: '0.1' },
  { key: 'carbsG', label: 'Carbs', unit: 'g', step: '0.1' },
  { key: 'fatG', label: 'Fat', unit: 'g', step: '0.1' },
]

const toText = (nutrition: Nutrition) =>
  Object.fromEntries(FIELDS.map(({ key }) => [key, String(nutrition[key])])) as Record<
    Field,
    string
  >

/** Numbers typed by hand often miss one macro; say so when they disagree by a lot. */
const mismatch = (nutrition: Nutrition) => {
  const fromMacros = caloriesFromMacros(nutrition)
  if (fromMacros === 0) return null
  const gap = Math.abs(fromMacros - nutrition.calories)
  return gap > Math.max(50, nutrition.calories * 0.15) ? fromMacros : null
}

type EntryFormProps = {
  initial: EntryFormValues
  submitLabel: string
  /** Save is off until this is done, so a second tap doesn't log the food twice. */
  onSubmit: (values: EntryFormValues) => void | Promise<void>
  /** True while something else about this food is saving, so Save has to wait. */
  isBusy?: boolean
  /** Extra buttons under Save, such as Delete. */
  children?: ReactNode
  /**
   * Changes when the numbers above the form change (the "how much did you eat" slider): the four
   * numbers are filled in again from `initial`, and the name, meal and note keep any edits.
   */
  numbersKey?: string
}

/** Name, meal and the four numbers of one food, all editable. */
export const MacrosEntryForm = ({
  initial,
  submitLabel,
  onSubmit,
  isBusy: isOtherBusy = false,
  children,
  numbersKey,
}: EntryFormProps) => {
  const id = useId()
  const [name, setName] = useState(initial.name)
  const [meal, setMeal] = useState<Meal>(initial.meal)
  const [numbers, setNumbers] = useState(() => toText(initial.nutrition))
  // Resets the numbers during render when the key changes, as React suggests over an effect.
  const [seenNumbersKey, setSeenNumbersKey] = useState(numbersKey)
  if (numbersKey !== seenNumbersKey) {
    setSeenNumbersKey(numbersKey)
    setNumbers(toText(initial.nutrition))
  }
  const [note, setNote] = useState(initial.note)
  const [error, setError] = useState<string | null>(null)
  const { isBusy, once } = useOneAtATime()

  const parsed = nutritionSchema.safeParse({
    calories: Number(numbers.calories || 0),
    proteinG: Number(numbers.proteinG || 0),
    carbsG: Number(numbers.carbsG || 0),
    fatG: Number(numbers.fatG || 0),
  })
  const fromMacros = parsed.success ? mismatch(parsed.data) : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('Name the food.')
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the numbers.')
    setError(null)
    const values = { name: name.trim(), meal, nutrition: parsed.data, note: note.trim() }
    void once(async () => onSubmit(values))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5" htmlFor={`${id}-name`}>
        <span className="text-sm font-medium">Food</span>
        <Input
          id={`${id}-name`}
          value={name}
          maxLength={FOOD_NAME_MAX_LENGTH}
          onChange={(event) => setName(event.target.value)}
          placeholder="Chicken rice"
        />
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Meal</legend>
        <div className="grid grid-cols-4 gap-1 rounded-md bg-muted p-1">
          {MEALS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={meal === option}
              onClick={() => setMeal(option)}
              className="h-9 rounded-sm text-sm font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              {MEAL_LABELS[option]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, label, unit, step }) => (
          <label key={key} className="flex flex-col gap-1.5" htmlFor={`${id}-${key}`}>
            <span className="text-sm font-medium">
              {label} <span className="font-normal text-muted-foreground">({unit})</span>
            </span>
            <Input
              id={`${id}-${key}`}
              type="number"
              inputMode="decimal"
              min="0"
              step={step}
              value={numbers[key]}
              onChange={(event) => setNumbers({ ...numbers, [key]: event.target.value })}
            />
          </label>
        ))}
      </div>
      {fromMacros !== null && (
        <p className="type-caption">
          The macros add up to about {fromMacros.toLocaleString('en-SG')} kcal. Check one is not
          missing.
        </p>
      )}

      <label className="flex flex-col gap-1.5" htmlFor={`${id}-note`}>
        <span className="text-sm font-medium">
          Note <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <Input
          id={`${id}-note`}
          value={note}
          maxLength={300}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Less rice, no skin"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="block" disabled={isBusy || isOtherBusy}>
        {submitLabel}
      </Button>
      {children}
    </form>
  )
}
