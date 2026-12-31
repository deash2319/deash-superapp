'use client'

import { ChevronDownIcon, GraduationCapIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { toast } from '@/lib/ui/toast'
import { recordText } from '../../domain/fitness-bests.entity'
import { effortFromBefore } from '../../domain/fitness-effort.entity'
import { isBodyweight, isTimed, type Exercise } from '../../domain/fitness-exercise.entity'
import { tooSoreMuscles } from '../../domain/fitness-body-entry.entity'
import { toDayKey } from '../../domain/fitness-day.entity'
import { musclesOf } from '../../domain/fitness-muscle.entity'
import { injuryLimitFor, type Injury } from '../../domain/fitness-injury.entity'
import {
  lastTimeText,
  suggestionFor,
  type SessionExercise,
} from '../../domain/fitness-session.entity'
import type { WeightSuggestion } from '../../domain/fitness-progression.entity'
import { nextSetNo } from '../../domain/fitness-set-queue.entity'
import { formatDuration, setText, topSet, type LiftSet } from '../../domain/fitness-workout.entity'
import type { SetEffort } from '../../domain/fitness.constants'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { EffortChips } from './fitness-effort-chips.component'
import { FormTipsSheet, type TipsState } from './fitness-form-tips-sheet.component'
import { InjuryChip } from './fitness-injury-chip.component'
import { SetChips } from './fitness-set-chips.component'
import { SetSteppers, type SetValue } from './fitness-set-steppers.component'

const DEFAULT_REPS = 8
/** A first hold, in seconds, when nothing was logged before. */
const DEFAULT_HOLD_SECONDS = 30

/** "Try 62.5 kg." with why; for a bodyweight exercise it talks about the weight added. */
export const suggestionText = (
  { weightKg, reason }: WeightSuggestion,
  repsHigh: number | null,
  isAdded = false,
) => {
  // Nothing to go on: for a bodyweight exercise no added weight is the plain start.
  if (weightKg === null) return isAdded ? '' : 'First time: start light.'
  const kg = isAdded ? `+${weightKg} kg` : `${weightKg} kg`
  const isPlain = isAdded && weightKg === 0
  if (reason === 'up') return `Try ${kg}: every set hit the top.`
  if (reason === 'more-reps') return `Try ${kg}: more reps than last time.`
  if (reason === 'injury') {
    return `${isPlain ? 'No added weight' : `Stay at ${kg} or less`}: it loads an area you marked as injured.`
  }
  if (reason === 'sore') {
    return `${isPlain ? 'No added weight' : `Stay at ${kg}`}: you said this muscle feels too sore.`
  }
  if (reason === 'same') {
    const stay = isPlain ? 'No added weight' : `Stay at ${kg}`
    return repsHigh ? `${stay} until every set hits ${repsHigh}.` : `${stay}.`
  }
  return isPlain ? '' : `Start at ${kg}.`
}

/** "3 sets · best 62.5 × 8", or what is planned, for an exercise shown folded up. */
export const doneSummary = (
  done: readonly LiftSet[],
  plan: SessionExercise['plan'] = null,
  isAdded = false,
  timed = false,
) => {
  const best = topSet(done)
  if (!best) {
    if (!plan) return 'No sets yet'
    if (timed) return `${plan.sets} ${plan.sets === 1 ? 'hold' : 'holds'} planned`
    const range =
      plan.repsLow === plan.repsHigh ? plan.repsHigh : `${plan.repsLow}–${plan.repsHigh}`
    return `${plan.sets} × ${range} planned`
  }
  const sets = `${done.length} ${done.length === 1 ? 'set' : 'sets'}`
  return `${sets} · best ${setText(best, isAdded)}`
}

type SetEditorProps = {
  set: LiftSet
  number: number
  stepKg: number
  /** A hold: the set's seconds change, not its weight and reps. */
  timed: boolean
  /** The body is the load, so the weight is what was added. */
  isAdded: boolean
  onDone: () => void
}

/** What to save of the steppers: a hold keeps its seconds in place of reps. */
const measuresOf = ({ weightKg, reps, durationSeconds }: SetValue, timed: boolean) =>
  timed ? { weightKg, reps: 0, durationSeconds } : { weightKg, reps }

/** Changes one logged set, any part of it, or deletes it; saved in the background. */
const SetEditor = ({ set, number, stepKg, timed, isAdded, onDone }: SetEditorProps) => {
  const { data, sets } = useFitnessStore()
  const [effort, setEffort] = useState(set.effort ?? null)
  const [value, setValue] = useState<SetValue>({
    weightKg: set.weightKg,
    reps: set.reps,
    durationSeconds: set.durationSeconds ?? DEFAULT_HOLD_SECONDS,
  })
  const save = () => {
    sets.change({ kind: 'update', id: set.id, ...measuresOf(value, timed), effort })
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
      <SetSteppers
        timed={timed}
        isAdded={isAdded}
        stepKg={stepKg}
        value={value}
        onChange={setValue}
      />
      <EffortChips
        value={effort}
        before={effortFromBefore({ ...set, ...measuresOf(value, timed) }, data.liftSets)}
        onChange={setEffort}
      />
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
  const now = useNow()
  const [tips, setTips] = useState<TipsState>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const timed = isTimed(exercise)
  const isAdded = isBodyweight(exercise)
  const tooSore = tooSoreMuscles(data.bodyEntries, toDayKey(now))
  const isSore = musclesOf(exercise).main.some((muscle) => tooSore.has(muscle))
  const hold = injuryLimitFor(exercise, injuries) ? 'injury' : isSore ? 'sore' : null
  const suggestion = suggestionFor(entry, exercise.stepKg, hold)
  const lastDone = entry.done.at(-1)
  // Starts from the set just done (copy last set), else the suggestion or last time's.
  const [value, setValue] = useState<SetValue>(() => {
    const previous = entry.last.at(-1)
    return {
      weightKg: lastDone?.weightKg ?? suggestion.weightKg ?? previous?.weightKg ?? 0,
      reps: lastDone?.reps ?? entry.plan?.repsHigh ?? previous?.reps ?? DEFAULT_REPS,
      durationSeconds:
        lastDone?.durationSeconds ?? previous?.durationSeconds ?? DEFAULT_HOLD_SECONDS,
    }
  })
  const [effort, setEffort] = useState<SetEffort | null>(null)
  const plan = entry.plan
  // A hold has no weight to suggest; last time's seconds are the guide.
  const guide = [
    lastTimeText(entry.last, isAdded),
    timed ? '' : suggestionText(suggestion, plan?.repsHigh ?? null, isAdded),
  ]
    .filter(Boolean)
    .join(' ')
  const editing = entry.done.find((set) => set.id === editingId) ?? null

  const log = () => {
    const set: LiftSet = {
      id: crypto.randomUUID(),
      workoutId,
      exerciseId: exercise.id,
      setNo: nextSetNo(data.liftSets, workoutId, exercise.id),
      ...measuresOf(value, timed),
      ...(effort && { effort }),
      doneAt: new Date(),
    }
    sets.change({ kind: 'log', set })
    const record = recordText(exercise, set, data.liftSets, data.repMaxes)
    if (record) toast.message(`${exercise.name} · ${record}`)
    setEditingId(null)
    setEffort(null)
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
      <Card as="section" aria-label={exercise.name} className="rounded-xl">
        <button
          type="button"
          aria-expanded={false}
          onClick={onExpand}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex flex-1 flex-col">
            <span className="font-semibold">{exercise.name}</span>
            <span className="type-caption tabular-nums">
              {doneSummary(entry.done, entry.plan, isAdded, timed)}
            </span>
          </span>
          <ChevronDownIcon aria-hidden className="size-5 text-muted-foreground" />
        </button>
      </Card>
    )
  }

  return (
    <Card as="section" aria-label={exercise.name} className="flex flex-col gap-3 rounded-xl p-4">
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
        isBodyweight={isAdded}
        onEdit={(set) => setEditingId((current) => (current === set.id ? null : set.id))}
      />
      {editing ? (
        <SetEditor
          key={editing.id}
          set={editing}
          number={entry.done.indexOf(editing) + 1}
          stepKg={exercise.stepKg}
          timed={timed}
          isAdded={isAdded}
          onDone={() => setEditingId(null)}
        />
      ) : (
        <>
          <SetSteppers
            timed={timed}
            isAdded={isAdded}
            stepKg={exercise.stepKg}
            value={value}
            onChange={setValue}
          />
          <EffortChips
            value={effort}
            before={effortFromBefore(
              { exerciseId: exercise.id, ...measuresOf(value, timed), doneAt: now },
              data.liftSets,
            )}
            onChange={setEffort}
          />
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
    </Card>
  )
}
