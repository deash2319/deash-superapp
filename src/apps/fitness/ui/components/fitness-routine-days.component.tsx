import { Card } from '@/lib/ui/card'
import { isBodyweight, isTimed, type Exercise } from '../../domain/fitness-exercise.entity'
import type { Injury } from '../../domain/fitness-injury.entity'
import type { RoutineDay, RoutineExercise } from '../../domain/fitness-routine.entity'
import { InjuryChip } from './fitness-injury-chip.component'

/** "3 × 6–8 · 57.5 kg · 2 min rest" for one planned exercise; "+10 kg" when it is added weight. */
export const planLine = (planned: RoutineExercise, exercise?: Exercise) => {
  const isHold = exercise ? isTimed(exercise) : false
  const plus = exercise && isBodyweight(exercise) ? '+' : ''
  const reps =
    planned.repsLow === planned.repsHigh
      ? `${planned.repsHigh}`
      : `${planned.repsLow}–${planned.repsHigh}`
  const rest =
    planned.restSeconds % 60 === 0 ? `${planned.restSeconds / 60} min` : `${planned.restSeconds} s`
  return [
    isHold
      ? `${planned.sets} ${planned.sets === 1 ? 'hold' : 'holds'}`
      : `${planned.sets} × ${reps}`,
    planned.targetKg === null ? null : `${plus}${planned.targetKg} kg`,
    `${rest} rest`,
  ]
    .filter(Boolean)
    .join(' · ')
}

type RoutineDaysProps = {
  days: readonly RoutineDay[]
  exercises: readonly Exercise[]
  injuries: readonly Injury[]
}

/** A routine day by day, with any exercise an injury touches marked. */
export const RoutineDays = ({ days, exercises, injuries }: RoutineDaysProps) =>
  days.map((day) => (
    <Card
      as="section"
      key={day.id}
      aria-label={day.name}
      className="flex flex-col gap-3 rounded-xl p-4"
    >
      <h2 className="type-heading">{day.name}</h2>
      <ul className="flex flex-col gap-3">
        {day.exercises.map((planned) => {
          const exercise = exercises.find((e) => e.id === planned.exerciseId)
          return (
            <li key={planned.id} className="flex flex-col gap-1">
              <span className="font-medium">{exercise?.name ?? 'Exercise'}</span>
              <span className="type-caption">{planLine(planned, exercise)}</span>
              {exercise && <InjuryChip exercise={exercise} injuries={injuries} />}
              {planned.note && <span className="type-caption">{planned.note}</span>}
            </li>
          )
        })}
      </ul>
    </Card>
  ))
