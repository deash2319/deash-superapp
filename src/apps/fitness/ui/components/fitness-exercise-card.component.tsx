'use client'

import { ChevronDownIcon, GraduationCapIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { isTimed, type Exercise } from '../../domain/fitness-exercise.entity'
import type { Injury } from '../../domain/fitness-injury.entity'
import {
  lastTimeText,
  suggestionFor,
  type SessionExercise,
} from '../../domain/fitness-session.entity'
import type { WeightSuggestion } from '../../domain/fitness-progression.entity'
import { nextSetNo } from '../../domain/fitness-set-queue.entity'
import { MAX_HOLD_SECONDS } from '../../domain/fitness.constants'
import { formatDuration, setText, topSet, type LiftSet } from '../../domain/fitness-workout.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FormTipsSheet, type TipsState } from './fitness-form-tips-sheet.component'
import { InjuryChip } from './fitness-injury-chip.component'
import { SetChips } from './fitness-set-chips.component'
import { Stepper } from './fitness-stepper.component'

const DEFAULT_REPS = 8
/** A first hold, in seconds, when nothing was logged before. */
const DEFAULT_HOLD_SECONDS = 30
const HOLD_STEP_SECONDS = 5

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

/** "3 sets · best 62.5 × 8", or what is planned, for an exercise shown folded up. */
export const doneSummary = (done: readonly LiftSet[], plan: SessionExercise['plan'] = null) => {
  const best = topSet(done)
  if (!best) {
    if (!plan) return 'No sets yet'
    const range =
      plan.repsLow === plan.repsHigh ? plan.repsHigh : `${plan.repsLow}–${plan.repsHigh}`
    return `${plan.sets} × ${range} planned`
  }
  const sets = `${done.length} ${done.length === 1 ? 'set' : 'sets'}`
  return `${sets} · best ${setText(best)}`
}

/** The seconds stepper for a timed exercise, in place of weight and reps. */
const HoldStepper = ({ value, onChange }: { value: number; onChange: (value: number) => void }) => (
  <Stepper
    label="Time"
    unit="s"
    value={value}
    step={HOLD_STEP_SECONDS}
    min={HOLD_STEP_SECONDS}
    max={MAX_HOLD_SECONDS}
    whole
    onChange={onChange}
  />
)

type SetEditorProps = {
  set: LiftSet
  number: number
  stepKg: number
  /** A hold: the set's seconds change, not its weight and reps. */
  timed: boolean
  onDone: () => void
}

/** Changes one logged set's weight and reps (or its time held), or deletes it; saved in the background. */
const SetEditor = ({ set, number, stepKg, timed, onDone }: SetEditorProps) => {
  const { sets } = useFitnessStore()
  const [weightKg, setWeightKg] = useState(set.weightKg)
  const [reps, setReps] = useState(set.reps)
  const [seconds, setSeconds] = useState(set.durationSeconds ?? DEFAULT_HOLD_SECONDS)
  const save = () => {
    sets.change(
      timed
        ? { kind: 'update', id: set.id, weightKg: 0, reps: 0, durationSeconds: seconds }
        : { kind: 'update', id: set.id, weightKg, reps },
    )
    onDone()
  }
  const remove = () => {
    sets.change({ kind: 'delete', id: set.id })
    onDone()
  }
  return (
    <div
      role="group"
      aria-label={`Change set ${number}`}
      className="flex flex-col gap-3 rounded-lg bg-secondary p-3"
    >
      <p className="type-caption">Set {number}</p>
      <div className="flex gap-3">
        {timed ? (
          <HoldStepper value={seconds} onChange={setSeconds} />
        ) : (
          <>
            <Stepper
              label="Weight"
              unit="kg"
              value={weightKg}
              step={stepKg}
              max={500}
              onChange={setWeightKg}
            />
            <Stepper label="Reps" whole value={reps} step={1} max={100} onChange={setReps} />
          </>
        )}
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={save}>
          Save set {number}
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Delete set ${number}`}
          onClick={remove}
        >
          <Trash2Icon />
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

type ExerciseCardProps = {
  workoutId: string
  entry: SessionExercise
  exercise: Exercise
  injuries: readonly Injury[]
  /** The rest to start after a set: the one picked for this exercise, or the routine's. */
  restSeconds: number
  /** Folded to one line: the exercise has been moved on from. */
  isCollapsed?: boolean
  /** Unfolds the exercise, to log more sets or change one. */
  onExpand?: () => void
  /** Called with the rest time after a set is logged, to start the rest timer. */
  onLogged: (restSeconds: number) => void
}

/**
 * One exercise in today's workout: what to lift, the sets done, and a quick way to log the next.
 * A set shows the moment it is logged and is saved in the background, so the gym's signal never
 * holds up the next set. Tapping a set changes it.
 */
export const ExerciseCard = ({
  workoutId,
  entry,
  exercise,
  injuries,
  restSeconds,
  isCollapsed = false,
  onExpand,
  onLogged,
}: ExerciseCardProps) => {
  const { data, ask, sets } = useFitnessStore()
  const [tips, setTips] = useState<TipsState>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const timed = isTimed(exercise)
  const suggestion = suggestionFor(entry, exercise.stepKg)
  const lastDone = entry.done.at(-1)
  // Starts from the set just done (copy last set), else the suggestion or last time's.
  const [weightKg, setWeightKg] = useState(
    () => lastDone?.weightKg ?? suggestion.weightKg ?? entry.last.at(-1)?.weightKg ?? 20,
  )
  const [reps, setReps] = useState(
    () => lastDone?.reps ?? entry.plan?.repsHigh ?? entry.last.at(-1)?.reps ?? DEFAULT_REPS,
  )
  const [seconds, setSeconds] = useState(
    () => lastDone?.durationSeconds ?? entry.last.at(-1)?.durationSeconds ?? DEFAULT_HOLD_SECONDS,
  )
  const plan = entry.plan
  // A hold has no weight to suggest; last time's seconds are the guide.
  const guide = [
    lastTimeText(entry.last),
    timed ? '' : suggestionText(suggestion, plan?.repsHigh ?? null),
  ]
    .filter(Boolean)
    .join(' ')
  const editing = entry.done.find((set) => set.id === editingId) ?? null

  const log = () => {
    sets.change({
      kind: 'log',
      set: {
        id: crypto.randomUUID(),
        workoutId,
        exerciseId: exercise.id,
        setNo: nextSetNo(data.liftSets, workoutId, exercise.id),
        ...(timed ? { weightKg: 0, reps: 0, durationSeconds: seconds } : { weightKg, reps }),
        doneAt: new Date(),
      },
    })
    setEditingId(null)
    onLogged(restSeconds)
  }

  const showTips = async () => {
    setTips('loading')
    const answer = await ask((app) => app.getFormTips(exercise.id))
    setTips((current) => (current === null ? null : (answer ?? 'failed')))
  }

  const undo = () => {
    if (lastDone) sets.change({ kind: 'delete', id: lastDone.id })
  }

  if (isCollapsed) {
    return (
      <section aria-label={exercise.name} className="rounded-xl bg-card text-card-foreground">
        <button
          type="button"
          aria-expanded={false}
          onClick={onExpand}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex flex-1 flex-col">
            <span className="font-semibold">{exercise.name}</span>
            <span className="type-caption tabular-nums">{doneSummary(entry.done, entry.plan)}</span>
          </span>
          <ChevronDownIcon aria-hidden className="size-5 text-muted-foreground" />
        </button>
      </section>
    )
  }

  return (
    <section
      aria-label={exercise.name}
      className="flex flex-col gap-3 rounded-xl bg-card p-4 text-card-foreground"
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="type-heading">{exercise.name}</h3>
          {plan && !timed && (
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
      <SetChips
        done={entry.done}
        planned={plan?.sets ?? 0}
        editingId={editingId}
        onEdit={(set) => setEditingId((current) => (current === set.id ? null : set.id))}
      />
      {editing ? (
        <SetEditor
          key={editing.id}
          set={editing}
          number={entry.done.indexOf(editing) + 1}
          stepKg={exercise.stepKg}
          timed={timed}
          onDone={() => setEditingId(null)}
        />
      ) : (
        <>
          <div className="flex gap-3">
            {timed ? (
              <HoldStepper value={seconds} onChange={setSeconds} />
            ) : (
              <>
                <Stepper
                  label="Weight"
                  unit="kg"
                  value={weightKg}
                  step={exercise.stepKg}
                  max={500}
                  onChange={setWeightKg}
                />
                <Stepper label="Reps" whole value={reps} step={1} max={100} onChange={setReps} />
              </>
            )}
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={log}>
              Log set {entry.done.length + 1} · {formatDuration(restSeconds)} rest
            </Button>
            {lastDone && (
              <Button variant="secondary" size="icon" aria-label="Undo last set" onClick={undo}>
                <Undo2Icon />
              </Button>
            )}
          </div>
        </>
      )}
      <FormTipsSheet exerciseName={exercise.name} tips={tips} onClose={() => setTips(null)} />
    </section>
  )
}
