'use client'

import { DumbbellIcon, HeartPulseIcon, HistoryIcon } from 'lucide-react'
import { useState } from 'react'
import { Card } from '@/lib/ui/card'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { ListRow } from '@/lib/ui/list-row'
import { Select } from '@/lib/ui/select'
import { EmptyState } from '@/lib/ui/states'
import { dayLabel } from '../../domain/fitness-day.entity'
import { bestLines, threeRepHistory } from '../../domain/fitness-bests.entity'
import { isBodyweight, isTimed } from '../../domain/fitness-exercise.entity'
import { isOpenWorkout, workoutMinutes, type Workout } from '../../domain/fitness-workout.entity'
import { ThreeRepChart } from '../components/fitness-three-rep-chart.component'
import { WorkoutSheet } from '../components/fitness-workout-sheet.component'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

/** The exercise logged most often, so the chart opens on something with a story. */
const mostLogged = (exerciseIds: readonly string[]) => {
  const counts = new Map<string, number>()
  for (const id of exerciseIds) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Past workouts, newest first, and how one lift has progressed. */
export const FitnessHistoryScreen = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  const [openId, setOpenId] = useState<string | null>(null)
  const [chosenId, setChosenId] = useState<string | null>(null)

  const done = data.workouts.filter((workout) => !isOpenWorkout(workout))
  const logged = data.exercises.filter((exercise) =>
    data.liftSets.some((set) => set.exerciseId === exercise.id),
  )
  const loggedIds = new Set(logged.map((exercise) => exercise.id))
  const chartId =
    chosenId ??
    mostLogged(data.liftSets.map((set) => set.exerciseId).filter((id) => loggedIds.has(id)))
  const chartExercise = logged.find((exercise) => exercise.id === chartId) ?? null
  // Added weight and time held have no 3-rep max to chart, so those are said in words.
  const isInWords = chartExercise && (isTimed(chartExercise) || isBodyweight(chartExercise))
  const opened: Workout | null = done.find((workout) => workout.id === openId) ?? null

  const summary = (workout: Workout) =>
    [
      dayLabel(workout.startedAt, now),
      `${workoutMinutes(workout, now)} min`,
      workout.calories ? `${workout.calories.kcal} kcal` : null,
    ]
      .filter(Boolean)
      .join(' · ')

  return (
    <GlassPanel className="flex flex-col gap-5">
      <h1 className="type-title">History</h1>
      {chartExercise && (
        <Card as="section" aria-label="Progress" className="flex flex-col gap-3 rounded-xl p-4">
          <label className="flex flex-col gap-1.5 type-caption">
            {isInWords ? 'Bests for' : 'Estimated 3-rep max for'}
            <Select
              value={chartExercise.id}
              onChange={(event) => setChosenId(event.target.value)}
              className="h-11"
            >
              {logged.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </Select>
          </label>
          {isInWords ? (
            <ul className="flex flex-col gap-1">
              {bestLines(chartExercise, data.liftSets).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <ThreeRepChart
              name={chartExercise.name}
              points={threeRepHistory(chartExercise.id, data.liftSets, done)}
            />
          )}
        </Card>
      )}
      {done.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon aria-hidden className="size-8 text-muted-foreground" />}
          title="No workouts yet"
          message="Finished workouts and cardio show up here."
        />
      ) : (
        <ul aria-label="Workouts" className="-mx-5 flex flex-col divide-y">
          {done.map((workout) => (
            <li key={workout.id}>
              <ListRow
                asChild
                title={workout.name}
                subtitle={summary(workout)}
                leading={
                  workout.kind === 'cardio' ? (
                    <HeartPulseIcon aria-hidden className="size-5 text-(--fitness-accent-text)" />
                  ) : (
                    <DumbbellIcon aria-hidden className="size-5 text-(--fitness-accent-text)" />
                  )
                }
              >
                <button type="button" onClick={() => setOpenId(workout.id)} />
              </ListRow>
            </li>
          ))}
        </ul>
      )}
      <WorkoutSheet workout={opened} onClose={() => setOpenId(null)} />
    </GlassPanel>
  )
}
