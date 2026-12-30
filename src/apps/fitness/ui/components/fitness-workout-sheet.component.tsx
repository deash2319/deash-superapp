'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { dayLabel, timeLabel } from '../../domain/fitness-day.entity'
import { describeSets } from '../../domain/fitness-progression.entity'
import { describeCardio, workoutMinutes, type Workout } from '../../domain/fitness-workout.entity'
import { CARDIO_ACTIVITIES } from '../../domain/fitness.constants'
import { useCoachEstimate } from '../hooks/use-fitness-coach-estimate.hook'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CoachPrivacy } from './fitness-coach-privacy.component'
import { FIELD, readNumber } from './fitness-form'

const SOURCE_LABELS = {
  manual: 'entered by you',
  formula: 'estimated',
  ai: 'estimated by the coach',
}

type WorkoutSheetProps = { workout: Workout | null; onClose: () => void }

/** Everything done in one workout, with its calories to correct and a way to delete it. */
export const WorkoutSheet = ({ workout, onClose }: WorkoutSheetProps) => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const [error, setError] = useState('')
  const coach = useCoachEstimate()

  const close = () => {
    setError('')
    coach.clear()
    onClose()
  }

  const sets = workout ? data.liftSets.filter((set) => set.workoutId === workout.id) : []
  const exerciseIds = [...new Set(sets.map((set) => set.exerciseId))]
  const entries = workout
    ? data.cardioEntries.filter((entry) => entry.workoutId === workout.id)
    : []
  const nameOf = (id: string) =>
    data.exercises.find((exercise) => exercise.id === id)?.name ?? 'Exercise'

  const saveCalories = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!workout) return
    const kcal = readNumber(new FormData(event.currentTarget), 'kcal')
    if (kcal !== null && (!Number.isInteger(kcal) || kcal < 0 || kcal > 5000)) {
      return setError('Enter whole calories between 0 and 5000, or leave it empty.')
    }
    setError('')
    const id = workout.id
    await run(
      (app) =>
        app.setCalories({
          workoutId: id,
          calories: kcal === null ? null : { kcal, source: 'manual' },
        }),
      'Calories saved',
    )
  }

  const remove = async () => {
    if (!workout || !window.confirm(`Delete ${workout.name}?`)) return
    const id = workout.id
    if (await run((app) => app.deleteWorkout(id), 'Workout deleted')) close()
  }

  return (
    <Sheet
      open={workout !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={workout?.name ?? 'Workout'}
      description={
        workout
          ? `${dayLabel(workout.startedAt, now)} at ${timeLabel(workout.startedAt)} · ${workoutMinutes(workout, now)} min`
          : undefined
      }
    >
      {workout && (
        <>
          {exerciseIds.length > 0 && (
            <ul aria-label="Lifts" className="flex flex-col gap-2">
              {exerciseIds.map((id) => (
                <li key={id} className="flex flex-col">
                  <span className="font-medium">{nameOf(id)}</span>
                  <span className="type-caption">
                    {describeSets(sets.filter((set) => set.exerciseId === id))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {entries.map((entry) => (
            <p key={entry.id}>
              <span className="font-medium">{CARDIO_ACTIVITIES[entry.activity].label}</span>{' '}
              <span className="type-caption">{describeCardio(entry)}</span>
            </p>
          ))}
          {exerciseIds.length === 0 && entries.length === 0 && (
            <p className="type-caption">Nothing was logged in this workout.</p>
          )}
          <form
            key={`${workout.id}-${workout.calories?.kcal ?? 'none'}`}
            aria-label="Calories"
            onSubmit={saveCalories}
            className="flex items-end gap-3 border-t pt-4"
          >
            <label className={FIELD}>
              {workout.calories
                ? `Calories (${SOURCE_LABELS[workout.calories.source]})`
                : 'Calories'}
              <Input
                name="kcal"
                inputMode="numeric"
                placeholder="Add your body weight on Me to estimate"
                defaultValue={workout.calories ? String(workout.calories.kcal) : ''}
              />
            </label>
            <Button type="submit" variant="secondary">
              Save
            </Button>
          </form>
          <p className="type-caption">
            Enter active calories, without rest: Macros adds them to your target.
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button
            variant="secondary"
            size="block"
            onClick={() => void coach.estimate(workout.id)}
            disabled={coach.isEstimating}
          >
            {coach.isEstimating ? 'Asking the coach…' : 'Estimate with the coach'}
          </Button>
          {coach.note && <p className="type-caption">Coach: {coach.note}</p>}
          <CoachPrivacy />
          <Button variant="destructive" size="block" onClick={remove}>
            Delete workout
          </Button>
        </>
      )}
    </Sheet>
  )
}
