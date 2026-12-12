'use client'

import { HeartPulseIcon, PlayIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import type { Exercise } from '../../domain/fitness-exercise.entity'
import { nextRoutineDay, routineWeek, type RoutineDay } from '../../domain/fitness-routine.entity'
import { lastSetsFor, sessionExercises } from '../../domain/fitness-session.entity'
import {
  isOpenWorkout,
  isThisWeek,
  workoutMinutes,
  type Workout,
} from '../../domain/fitness-workout.entity'
import { AddExerciseSheet } from '../components/fitness-add-exercise-sheet.component'
import { CardioSheet } from '../components/fitness-cardio-sheet.component'
import { ExerciseCard } from '../components/fitness-exercise-card.component'
import { InjuryChip } from '../components/fitness-injury-chip.component'
import { RestBanner } from '../components/fitness-rest-banner.component'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useRestTimer } from '../hooks/use-fitness-rest-timer.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-1 flex-col rounded-xl bg-card p-3">
    <span className="text-xl font-bold tabular-nums">{value}</span>
    <span className="type-caption">{label}</span>
  </div>
)

/** Workouts, sets and calories so far this week. */
const WeekStats = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  const week = data.workouts.filter((workout) => isThisWeek(workout.startedAt, now))
  const ids = new Set(week.map((workout) => workout.id))
  const sets = data.liftSets.filter((set) => ids.has(set.workoutId)).length
  const kcal = week.reduce((sum, workout) => sum + (workout.calories?.kcal ?? 0), 0)
  return (
    <section aria-label="This week" className="flex gap-2">
      <Stat label="workouts this week" value={String(week.length)} />
      <Stat label="sets" value={String(sets)} />
      <Stat label="kcal" value={kcal.toLocaleString()} />
    </section>
  )
}

/** The routine's next day, ready to start. */
const NextDay = ({ day }: { day: RoutineDay }) => {
  const { data, run } = useFitnessStore()
  const nameOf = (id: string) => data.exercises.find((exercise) => exercise.id === id)
  return (
    <section aria-label="Next workout" className="flex flex-col gap-3 rounded-xl bg-card p-4">
      <div>
        <p className="type-caption">Up next</p>
        <h2 className="type-heading">{day.name}</h2>
      </div>
      <ul className="flex flex-col gap-2">
        {day.exercises.map((planned) => {
          const exercise = nameOf(planned.exerciseId)
          return (
            <li key={planned.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium">{exercise?.name ?? 'Exercise'}</span>
              <span className="type-caption">
                {planned.sets} × {planned.repsLow}–{planned.repsHigh}
                {planned.targetKg !== null && ` · ${planned.targetKg} kg`}
              </span>
              {exercise && <InjuryChip exercise={exercise} injuries={data.injuries} />}
            </li>
          )
        })}
      </ul>
      <Button
        size="block"
        onClick={() =>
          void run(
            (app) => app.startWorkout({ name: day.name, routineDayId: day.id }),
            `${day.name} started`,
          )
        }
      >
        <PlayIcon />
        Start {day.name.toLowerCase()}
      </Button>
    </section>
  )
}

type OpenWorkoutProps = { workout: Workout; onFinished: () => void }

/** The workout in progress: one card per exercise, and the rest timer between sets. */
const OpenWorkout = ({ workout, onFinished }: OpenWorkoutProps) => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const timer = useRestTimer()
  const [extraIds, setExtraIds] = useState<string[]>([])
  const [isAdding, setIsAdding] = useState(false)

  const planned = sessionExercises(workout, data.routine, data.liftSets, data.workouts)
  const extras = extraIds
    .filter((id) => !planned.some((entry) => entry.exerciseId === id))
    .map((exerciseId) => ({
      exerciseId,
      plan: null,
      done: [],
      last: lastSetsFor(exerciseId, workout.id, data.liftSets, data.workouts),
    }))
  const entries = [...planned, ...extras]

  const finish = async () => {
    const isDone = await run(
      (app) => app.finishWorkout(workout.id),
      (finished) =>
        finished.calories ? `Workout saved · ${finished.calories.kcal} kcal` : 'Workout saved',
    )
    if (isDone) {
      timer.stop()
      onFinished()
    }
  }

  const discard = async () => {
    if (!window.confirm(`Discard ${workout.name} and its sets?`)) return
    if (await run((app) => app.deleteWorkout(workout.id), 'Workout discarded')) {
      timer.stop()
      onFinished()
    }
  }

  return (
    <section aria-label={workout.name} className="flex flex-col gap-3">
      <div>
        <h2 className="type-heading">{workout.name}</h2>
        <p className="type-caption">Started {workoutMinutes(workout, now)} min ago</p>
      </div>
      {entries.map((entry) => {
        const exercise = data.exercises.find((e) => e.id === entry.exerciseId)
        return exercise ? (
          <ExerciseCard
            key={entry.exerciseId}
            workoutId={workout.id}
            entry={entry}
            exercise={exercise}
            injuries={data.injuries}
            onLogged={timer.start}
          />
        ) : null
      })}
      <Button variant="secondary" size="block" onClick={() => setIsAdding(true)}>
        <PlusIcon />
        Add exercise
      </Button>
      <Button size="block" onClick={finish}>
        Finish workout
      </Button>
      <Button variant="ghost" onClick={discard}>
        Discard workout
      </Button>
      <AddExerciseSheet
        open={isAdding}
        excludeIds={entries.map((entry) => entry.exerciseId)}
        onPick={(exercise: Exercise) => setExtraIds((ids) => [...ids, exercise.id])}
        onClose={() => setIsAdding(false)}
      />
      <RestBanner timer={timer} />
    </section>
  )
}

/** Today: the workout in progress, or the next one to start, and cardio to log. */
export const FitnessTodayScreen = () => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const [isLoggingCardio, setIsLoggingCardio] = useState(false)
  const [finishedCount, setFinishedCount] = useState(0)
  const open = data.workouts.find(isOpenWorkout) ?? null
  const next = data.routine ? nextRoutineDay(data.routine, data.workouts) : null

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="type-title">Today</h1>
        {data.routine && (
          <p className="type-caption">
            {data.routine.name} · Week {routineWeek(data.routine, now)}
          </p>
        )}
      </header>
      <WeekStats />
      {open ? (
        <OpenWorkout
          key={`${open.id}-${finishedCount}`}
          workout={open}
          onFinished={() => setFinishedCount((count) => count + 1)}
        />
      ) : (
        <>
          {next && <NextDay day={next} />}
          <Button
            variant={next ? 'secondary' : 'primary'}
            size="block"
            onClick={() =>
              void run(
                (app) => app.startWorkout({ name: 'Workout', routineDayId: null }),
                'Workout started',
              )
            }
          >
            <PlayIcon />
            Start an empty workout
          </Button>
        </>
      )}
      <Button variant="secondary" size="block" onClick={() => setIsLoggingCardio(true)}>
        <HeartPulseIcon />
        Log cardio
      </Button>
      <CardioSheet open={isLoggingCardio} onClose={() => setIsLoggingCardio(false)} />
    </div>
  )
}
