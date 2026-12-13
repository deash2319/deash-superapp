'use client'

import { CalendarRangeIcon } from 'lucide-react'
import { EmptyState } from '@/lib/ui/states'
import { routineWeek, type RoutineExercise } from '../../domain/fitness-routine.entity'
import { ROUTINE_GOALS } from '../../domain/fitness.constants'
import { InjuryChip } from '../components/fitness-injury-chip.component'
import { NotMedicalAdvice } from '../components/fitness-not-medical.component'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

/** "3 × 6–8 · 57.5 kg · 2 min rest" for one planned exercise. */
export const planLine = (planned: RoutineExercise) => {
  const reps =
    planned.repsLow === planned.repsHigh
      ? `${planned.repsHigh}`
      : `${planned.repsLow}–${planned.repsHigh}`
  const rest =
    planned.restSeconds % 60 === 0 ? `${planned.restSeconds / 60} min` : `${planned.restSeconds} s`
  return [
    `${planned.sets} × ${reps}`,
    planned.targetKg === null ? null : `${planned.targetKg} kg`,
    `${rest} rest`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** The active routine, day by day, with any exercise an injury touches marked. */
export const FitnessPlanScreen = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  const routine = data.routine

  if (!routine) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="type-title">Plan</h1>
        <EmptyState
          icon={<CalendarRangeIcon aria-hidden className="size-8 text-muted-foreground" />}
          title="No routine yet"
          message="The AI coach will build one from your 3-rep maxes and injuries."
        />
        <NotMedicalAdvice />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="type-title">{routine.name}</h1>
        <p className="type-caption">
          {ROUTINE_GOALS[routine.goal]} · {routine.daysPerWeek} days a week · Week{' '}
          {routineWeek(routine, now)}
          {routine.madeBy === 'ai' && ' · built by the coach'}
        </p>
      </header>
      {routine.summary && <p>{routine.summary}</p>}
      {routine.days.map((day) => (
        <section
          key={day.id}
          aria-label={day.name}
          className="flex flex-col gap-3 rounded-xl bg-card p-4"
        >
          <h2 className="type-heading">{day.name}</h2>
          <ul className="flex flex-col gap-3">
            {day.exercises.map((planned) => {
              const exercise = data.exercises.find((e) => e.id === planned.exerciseId)
              return (
                <li key={planned.id} className="flex flex-col gap-1">
                  <span className="font-medium">{exercise?.name ?? 'Exercise'}</span>
                  <span className="type-caption">{planLine(planned)}</span>
                  {exercise && <InjuryChip exercise={exercise} injuries={data.injuries} />}
                  {planned.note && <span className="type-caption">{planned.note}</span>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <NotMedicalAdvice />
    </div>
  )
}
