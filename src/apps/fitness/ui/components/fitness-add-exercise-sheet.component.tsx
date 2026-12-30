'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { ListRow } from '@/lib/ui/list-row'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import {
  byMostDone,
  EXERCISE_LIBRARY,
  LIBRARY_KEYS,
  exerciseDraftSchema,
  exerciseLabel,
  isTimed,
  timesDone,
  type Exercise,
} from '../../domain/fitness-exercise.entity'
import {
  BODY_AREAS,
  BODY_AREA_LABELS,
  DEFAULT_STEP_KG,
  EQUIPMENT,
  EQUIPMENT_LABELS,
  EXERCISE_MEASURE_LABELS,
  EXERCISE_MEASURES,
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type Equipment,
  type MuscleGroup,
} from '../../domain/fitness.constants'
import type { NewExercise } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { ChoiceChips } from './fitness-choice-chips.component'
import { FIELD, readNumber, readText } from './fitness-form'
import { InjuryChip } from './fitness-injury-chip.component'

type Filter<T extends string> = T | 'all'

/** One filter of the exercise list, with All first (feedback, 17 Dec). */
const ChipFilter = <T extends string>({
  options,
  labels,
  ...rest
}: {
  label: string
  value: Filter<T>
  options: readonly T[]
  labels: Record<T, string>
  onChange: (value: Filter<T>) => void
}) => (
  <ChoiceChips<Filter<T>>
    {...rest}
    options={['all', ...options]}
    labels={{ ...labels, all: 'All' } as Record<Filter<T>, string>}
  />
)

type Choice = { muscleGroup: MuscleGroup; equipment: Equipment }

const matches = (choice: Choice, muscle: Filter<MuscleGroup>, equipment: Filter<Equipment>) =>
  (muscle === 'all' || choice.muscleGroup === muscle) &&
  (equipment === 'all' || choice.equipment === equipment)

type AddExerciseSheetProps = {
  open: boolean
  /** Exercises already in the workout, left out of the list. */
  excludeIds: readonly string[]
  onPick: (exercise: Exercise) => void
  onClose: () => void
}

/**
 * Pick another exercise for today's workout, from the household's list (the ones you do most
 * first) or a new one.
 */
export const AddExerciseSheet = ({ open, excludeIds, onPick, onClose }: AddExerciseSheetProps) => {
  const { data, run } = useFitnessStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const [muscle, setMuscle] = useState<Filter<MuscleGroup>>('all')
  const [equipment, setEquipment] = useState<Filter<Equipment>>('all')
  const choices = data.exercises
    .filter((exercise) => !excludeIds.includes(exercise.id))
    .filter((exercise) => matches(exercise, muscle, equipment))
    // The ones done most often come first, so the usual picks need no scrolling.
    .sort(byMostDone(timesDone(data.liftSets)))
  const knownKeys = new Set(data.exercises.map((exercise) => exercise.libraryKey))
  const missing = LIBRARY_KEYS.filter(
    (key) => !knownKeys.has(key) && matches(EXERCISE_LIBRARY[key], muscle, equipment),
  )

  const close = () => {
    setError('')
    onClose()
  }

  const pick = (exercise: Exercise) => {
    onPick(exercise)
    close()
  }

  const addAndPick = (input: NewExercise) =>
    once(() =>
      run(
        (app) => app.addExercise(input),
        (exercise) => {
          pick(exercise)
          return `${exercise.name} added`
        },
      ),
    )

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const parsed = exerciseDraftSchema.safeParse({
      name: readText(form, 'name'),
      muscleGroup: readText(form, 'muscleGroup'),
      equipment: readText(form, 'equipment'),
      loadedAreas: form.getAll('areas').map(String),
      stepKg: readNumber(form, 'stepKg') ?? DEFAULT_STEP_KG,
      measure: readText(form, 'measure') || 'reps',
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
      <ChipFilter
        label="Muscle group"
        value={muscle}
        options={MUSCLE_GROUPS}
        labels={MUSCLE_GROUP_LABELS}
        onChange={setMuscle}
      />
      <ChipFilter
        label="Equipment"
        value={equipment}
        options={EQUIPMENT}
        labels={EQUIPMENT_LABELS}
        onChange={setEquipment}
      />
      {choices.length === 0 && missing.length === 0 && (
        <p className="type-caption">Nothing matches. Add it as a new exercise below.</p>
      )}
      <ul aria-label="Exercises" className="-mx-4 flex flex-col">
        {choices.map((exercise) => (
          <li key={exercise.id}>
            <ListRow
              asChild
              title={exercise.name}
              subtitle={`${exerciseLabel(exercise)}${isTimed(exercise) ? ' · Timed' : ''}`}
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
              subtitle={`${exerciseLabel(EXERCISE_LIBRARY[key])}${isTimed(EXERCISE_LIBRARY[key]) ? ' · Timed' : ''} · from the library`}
            >
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void addAndPick({ libraryKey: key })}
              />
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
        </div>
        <div className="flex gap-3">
          <label className={FIELD}>
            Muscle group
            <Select
              name="muscleGroup"
              defaultValue={muscle === 'all' ? 'chest' : muscle}
              className="h-11"
            >
              {MUSCLE_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {MUSCLE_GROUP_LABELS[group]}
                </option>
              ))}
            </Select>
          </label>
          <label className={FIELD}>
            Equipment
            <Select
              name="equipment"
              defaultValue={equipment === 'all' ? 'barbell' : equipment}
              className="h-11"
            >
              {EQUIPMENT.map((kind) => (
                <option key={kind} value={kind}>
                  {EQUIPMENT_LABELS[kind]}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <label className={FIELD}>
          Measured in
          <Select name="measure" defaultValue="reps" className="h-11">
            {EXERCISE_MEASURES.map((measure) => (
              <option key={measure} value={measure}>
                {EXERCISE_MEASURE_LABELS[measure]}
              </option>
            ))}
          </Select>
        </label>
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
        <Button type="submit" size="block" variant="secondary" disabled={isBusy}>
          Add new exercise
        </Button>
      </form>
    </Sheet>
  )
}
