'use client'

import { GraduationCapIcon, Undo2Icon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import type { Exercise } from '../../domain/fitness-exercise.entity'
import type { Injury } from '../../domain/fitness-injury.entity'
import {
  lastTimeText,
  suggestionFor,
  type SessionExercise,
} from '../../domain/fitness-session.entity'
import type { WeightSuggestion } from '../../domain/fitness-progression.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FormTipsSheet, type TipsState } from './fitness-form-tips-sheet.component'
import { InjuryChip } from './fitness-injury-chip.component'
import { SetChips } from './fitness-set-chips.component'
import { Stepper } from './fitness-stepper.component'

const DEFAULT_REST_SECONDS = 90
const DEFAULT_REPS = 8

/** "Try 62.5 kg." with why, or nothing when there is nothing to go on. */
export const suggestionText = (suggestion: WeightSuggestion, repsHigh: number | null) => {
  if (suggestion.weightKg === null) return ''
  if (suggestion.reason === 'up') return `Try ${suggestion.weightKg} kg: every set hit the top.`
  if (suggestion.reason === 'same') {
    return repsHigh
      ? `Stay at ${suggestion.weightKg} kg until every set hits ${repsHigh}.`
      : `Stay at ${suggestion.weightKg} kg.`
  }
  return `Start at ${suggestion.weightKg} kg.`
}

type ExerciseCardProps = {
  workoutId: string
  entry: SessionExercise
  exercise: Exercise
  injuries: readonly Injury[]
  /** Called with the rest time after a set is logged, to start the rest timer. */
  onLogged: (restSeconds: number) => void
}

/** One exercise in today's workout: what to lift, the sets done, and a quick way to log the next. */
export const ExerciseCard = ({
  workoutId,
  entry,
  exercise,
  injuries,
  onLogged,
}: ExerciseCardProps) => {
  const { run, ask } = useFitnessStore()
  const [tips, setTips] = useState<TipsState>(null)
  const suggestion = suggestionFor(entry, exercise.stepKg)
  const lastDone = entry.done.at(-1)
  const [weightKg, setWeightKg] = useState(
    () => lastDone?.weightKg ?? suggestion.weightKg ?? entry.last.at(-1)?.weightKg ?? 20,
  )
  const [reps, setReps] = useState(
    () => lastDone?.reps ?? entry.plan?.repsHigh ?? entry.last.at(-1)?.reps ?? DEFAULT_REPS,
  )
  const rest = entry.plan?.restSeconds ?? DEFAULT_REST_SECONDS
  const plan = entry.plan
  const guide = [lastTimeText(entry.last), suggestionText(suggestion, plan?.repsHigh ?? null)]
    .filter(Boolean)
    .join(' ')

  const log = async () => {
    const isLogged = await run(
      (app) => app.logSet({ workoutId, exerciseId: exercise.id, weightKg, reps }),
      `${exercise.name}: ${weightKg} kg × ${reps}`,
    )
    if (isLogged) onLogged(rest)
  }

  const showTips = async () => {
    setTips('loading')
    const answer = await ask((app) => app.getFormTips(exercise.id))
    setTips((current) => (current === null ? null : (answer ?? 'failed')))
  }

  const undo = () => {
    if (lastDone) void run((app) => app.deleteSet(lastDone.id), 'Last set removed')
  }

  return (
    <section
      aria-label={exercise.name}
      className="flex flex-col gap-3 rounded-xl bg-card p-4 text-card-foreground"
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="type-heading">{exercise.name}</h3>
          {plan && (
            <span className="shrink-0 type-caption">
              {plan.sets} ×{' '}
              {plan.repsLow === plan.repsHigh ? plan.repsHigh : `${plan.repsLow}–${plan.repsHigh}`}
            </span>
          )}
        </div>
        <InjuryChip exercise={exercise} injuries={injuries} />
        {guide && <p className="type-caption">{guide}</p>}
        <Button variant="ghost" className="self-start" onClick={showTips}>
          <GraduationCapIcon aria-hidden />
          Form tips
        </Button>
      </header>
      <SetChips done={entry.done} planned={plan?.sets ?? 0} />
      <div className="flex gap-3">
        <Stepper
          label="Weight"
          unit="kg"
          value={weightKg}
          step={exercise.stepKg}
          max={500}
          onChange={setWeightKg}
        />
        <Stepper label="Reps" value={reps} step={1} max={100} onChange={setReps} />
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={log}>
          Log set {entry.done.length + 1} · {rest} s rest
        </Button>
        {lastDone && (
          <Button variant="secondary" size="icon" aria-label="Undo last set" onClick={undo}>
            <Undo2Icon />
          </Button>
        )}
      </div>
      <FormTipsSheet exerciseName={exercise.name} tips={tips} onClose={() => setTips(null)} />
    </section>
  )
}
