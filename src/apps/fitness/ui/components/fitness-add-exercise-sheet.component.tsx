'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { ListRow } from '@/lib/ui/list-row'
import { Sheet } from '@/lib/ui/sheet'
import {
  EXERCISE_LIBRARY,
  LIBRARY_KEYS,
  exerciseDraftSchema,
  type Exercise,
} from '../../domain/fitness-exercise.entity'
import {
  BODY_AREAS,
  BODY_AREA_LABELS,
  DEFAULT_STEP_KG,
  EXERCISE_CATEGORIES,
  type ExerciseCategory,
} from '../../domain/fitness.constants'
import type { NewExercise } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FIELD, SELECT, readNumber, readText } from './fitness-form'
import { InjuryChip } from './fitness-injury-chip.component'

const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  core: 'Core',
}

type AddExerciseSheetProps = {
  open: boolean
  /** Exercises already in the workout, left out of the list. */
  excludeIds: readonly string[]
  onPick: (exercise: Exercise) => void
  onClose: () => void
}

/** Pick another exercise for today's workout, from the household's list or a new one. */
export const AddExerciseSheet = ({ open, excludeIds, onPick, onClose }: AddExerciseSheetProps) => {
  const { data, run } = useFitnessStore()
  const [error, setError] = useState('')
  const choices = data.exercises
    .filter((exercise) => !excludeIds.includes(exercise.id))
    .sort((a, b) => a.name.localeCompare(b.name))
  const knownKeys = new Set(data.exercises.map((exercise) => exercise.libraryKey))
  const missing = LIBRARY_KEYS.filter((key) => !knownKeys.has(key))

  const close = () => {
    setError('')
    onClose()
  }

  const pick = (exercise: Exercise) => {
    onPick(exercise)
    close()
  }

  const addAndPick = (input: NewExercise) =>
    run(
      (app) => app.addExercise(input),
      (exercise) => {
        pick(exercise)
        return `${exercise.name} added`
      },
    )

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const parsed = exerciseDraftSchema.safeParse({
      name: readText(form, 'name'),
      category: readText(form, 'category'),
      loadedAreas: form.getAll('areas').map(String),
      stepKg: readNumber(form, 'stepKg') ?? DEFAULT_STEP_KG,
    })
    if (!parsed.success) return setError('Give the exercise a name.')
    await addAndPick({ draft: parsed.data })
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => !isOpen && close()}
      title="Add exercise"
      description="Exercises are shared with your household."
    >
      <ul aria-label="Exercises" className="-mx-4 flex flex-col">
        {choices.map((exercise) => (
          <li key={exercise.id}>
            <ListRow
              asChild
              title={exercise.name}
              subtitle={CATEGORY_LABELS[exercise.category]}
              trailing={<InjuryChip exercise={exercise} injuries={data.injuries} />}
            >
              <button type="button" onClick={() => pick(exercise)} />
            </ListRow>
          </li>
        ))}
        {missing.map((key) => (
          <li key={key}>
            <ListRow
              asChild
              title={EXERCISE_LIBRARY[key].name}
              subtitle={`${CATEGORY_LABELS[EXERCISE_LIBRARY[key].category]} · from the library`}
            >
              <button type="button" onClick={() => void addAndPick({ libraryKey: key })} />
            </ListRow>
          </li>
        ))}
      </ul>
      <form
        aria-label="New exercise"
        onSubmit={create}
        className="flex flex-col gap-3 border-t pt-4"
      >
        <h3 className="type-heading">New exercise</h3>
        <div className="flex gap-3">
          <label className={FIELD}>
            Name
            <Input name="name" maxLength={60} />
          </label>
          <label className={FIELD}>
            Type
            <select name="category" defaultValue="push" className={SELECT}>
              {EXERCISE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="type-caption">Puts weight through</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {BODY_AREAS.map((area) => (
              <label key={area} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="areas"
                  value={area}
                  className="size-4 accent-primary"
                />
                {BODY_AREA_LABELS[area]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={FIELD}>
          Smallest weight jump (kg)
          <Input name="stepKg" inputMode="decimal" defaultValue={String(DEFAULT_STEP_KG)} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="block" variant="secondary">
          Add new exercise
        </Button>
      </form>
    </Sheet>
  )
}
