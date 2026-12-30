'use client'

import { Button } from '@/lib/ui/button'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { Workout } from '../../domain/fitness-workout.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CardioForm } from './fitness-cardio-form.component'
import { LiftEdit } from './fitness-lift-edit.component'

type WorkoutEditProps = {
  workout: Workout
  onSaved: () => void
  onCancel: () => void
  /** Whether leaving now would lose something. */
  onChanged: (isChanged: boolean) => void
}

/** Changes a finished workout, lifting or cardio, and saves it in one go. */
export const WorkoutEdit = ({ workout, onSaved, onCancel, onChanged }: WorkoutEditProps) => {
  const { data, run } = useFitnessStore()
  const { isBusy, once } = useOneAtATime()
  const entry = data.cardioEntries.find((cardio) => cardio.workoutId === workout.id)

  const save = (action: Parameters<typeof run>[0]) =>
    void once(async () => {
      if (await run(action, 'Workout changed')) onSaved()
    })

  if (!entry || !workout.endedAt) {
    return (
      <LiftEdit
        workout={workout}
        isBusy={isBusy}
        onSave={(revision) => save((app) => app.reviseLifting(revision))}
        onCancel={onCancel}
        onChanged={onChanged}
      />
    )
  }
  return (
    <>
      <CardioForm
        initialActivity={entry.activity}
        initial={{
          activity: entry.activity,
          durationSeconds: entry.durationSeconds,
          distanceMeters: entry.distanceMeters,
          avgHeartRate: entry.avgHeartRate,
          intensity: entry.intensity ?? 'moderate',
          danceStyle: entry.danceStyle,
          activePercent: entry.activePercent,
          note: workout.note,
          endedAt: workout.endedAt,
        }}
        saveLabel="Save changes"
        isBusy={isBusy}
        onSave={(cardio) => save((app) => app.reviseCardio({ workoutId: workout.id, cardio }))}
        onChange={() => onChanged(true)}
      />
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </>
  )
}
