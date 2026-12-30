'use client'

import { PencilIcon } from 'lucide-react'
import { useCallback, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { UnsavedChanges } from '@/lib/ui/unsaved-changes'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { dayLabel, timeLabel } from '../../domain/fitness-day.entity'
import { isBodyweight } from '../../domain/fitness-exercise.entity'
import { describeSets } from '../../domain/fitness-progression.entity'
import { describeCardio, workoutMinutes, type Workout } from '../../domain/fitness-workout.entity'
import { CARDIO_ACTIVITIES } from '../../domain/fitness.constants'
import { useCoachEstimate } from '../hooks/use-fitness-coach-estimate.hook'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CoachPrivacy } from './fitness-coach-privacy.component'
import { FIELD, readNumber } from './fitness-form'
import { WorkoutEdit } from './fitness-workout-edit.component'

const SOURCE_LABELS = {
  manual: 'entered by you',
  formula: 'estimated',
  ai: 'estimated by the coach',
}

type WorkoutSheetProps = { workout: Workout | null; onClose: () => void }

/** Where the sheet is: showing the workout, or changing it, with or without something to lose. */
type Editing = 'no' | 'untouched' | 'changed'

/** Everything done in one workout, to look at, change or delete, with its calories. */
export const WorkoutSheet = ({ workout, onClose }: WorkoutSheetProps) => {
  const { data, run, ask } = useFitnessStore()
  const now = useNow()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const coach = useCoachEstimate()
  const [editing, setEditing] = useState<Editing>('no')
  const [isAsking, setIsAsking] = useState(false)
  /** The workout changed under the coach's figure, which was kept. */
  const [isStale, setIsStale] = useState(false)
  const markChanged = useCallback(
    (isChanged: boolean) => setEditing(isChanged ? 'changed' : 'untouched'),
    [],
  )

  const stopEditing = () => {
    setEditing('no')
    setIsAsking(false)
  }

  const close = () => {
    setError('')
    coach.clear()
    setIsStale(false)
    stopEditing()
    onClose()
  }

  /** Leaves the form, or the sheet, unless something typed would be lost: then it asks first. */
  const leave = (go: () => void) => (editing === 'changed' ? setIsAsking(true) : go())

  const saved = () => {
    stopEditing()
    coach.clear()
    setIsStale(workout?.calories?.source === 'ai')
  }

  const estimate = async (workoutId: string) => {
    await coach.estimate(workoutId)
    setIsStale(false)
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

  const remove = () =>
    once(async () => {
      if (!workout) return
      const { id, name } = workout
      const deleted = await ask((app) => app.deleteWorkout(id))
      if (!deleted) return
      close()
      const undo = () => void run((app) => app.restoreWorkout(deleted), `${name} is back`)
      toast.message(`${name} deleted`, { action: { label: 'Undo', onClick: undo } })
    })

  return (
    <Sheet
      open={workout !== null}
      onOpenChange={(isOpen) => !isOpen && leave(close)}
      title={editing === 'no' ? (workout?.name ?? 'Workout') : 'Edit workout'}
      description={
        workout && editing === 'no'
          ? `${dayLabel(workout.startedAt, now)} at ${timeLabel(workout.startedAt)} · ${workoutMinutes(workout, now)} min`
          : undefined
      }
    >
      {workout && editing !== 'no' && (
        <>
          {isAsking && (
            <UnsavedChanges
              about={workout.name}
              onKeepEditing={() => setIsAsking(false)}
              onDiscard={stopEditing}
              className="border-primary"
              takesFocus
            />
          )}
          <WorkoutEdit
            workout={workout}
            onSaved={saved}
            onCancel={() => leave(stopEditing)}
            onChanged={markChanged}
          />
        </>
      )}
      {workout && editing === 'no' && (
        <>
          {exerciseIds.length > 0 && (
            <ul aria-label="Lifts" className="flex flex-col gap-2">
              {exerciseIds.map((id) => (
                <li key={id} className="flex flex-col">
                  <span className="font-medium">{nameOf(id)}</span>
                  <span className="type-caption">
                    {describeSets(
                      sets.filter((set) => set.exerciseId === id),
                      data.exercises.some((e) => e.id === id && isBodyweight(e)),
                    )}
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
          <Button variant="secondary" size="block" onClick={() => setEditing('untouched')}>
            <PencilIcon aria-hidden />
            Edit
          </Button>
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
            onClick={() => void estimate(workout.id)}
            disabled={coach.isEstimating}
          >
            {coach.isEstimating ? 'Asking the coach…' : 'Estimate with the coach'}
          </Button>
          {isStale && (
            <p className="type-caption">
              The coach&apos;s figure is from before your changes. Ask again to update it.
            </p>
          )}
          {coach.note && <p className="type-caption">Coach: {coach.note}</p>}
          <CoachPrivacy />
          <Button
            variant="destructive"
            size="block"
            disabled={isBusy}
            onClick={() => void remove()}
          >
            Delete workout
          </Button>
        </>
      )}
    </Sheet>
  )
}
