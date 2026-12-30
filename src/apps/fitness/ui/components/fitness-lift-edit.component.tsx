'use client'

import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { toDayKey } from '../../domain/fitness-day.entity'
import { effortFromBefore } from '../../domain/fitness-effort.entity'
import { isBodyweight, isTimed, type Exercise } from '../../domain/fitness-exercise.entity'
import { isFinishedSpan, type LiftRevision } from '../../domain/fitness-revision.entity'
import { lastSetsFor } from '../../domain/fitness-session.entity'
import type { LiftSet, Workout } from '../../domain/fitness-workout.entity'
import { useLiftDraft } from '../hooks/use-fitness-lift-draft.hook'
import { readNow, useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { AddExerciseSheet } from './fitness-add-exercise-sheet.component'
import { EffortChips } from './fitness-effort-chips.component'
import { FIELD } from './fitness-form'
import { SetChips } from './fitness-set-chips.component'
import { SetSteppers } from './fitness-set-steppers.component'

type LiftEditProps = {
  workout: Workout
  isBusy: boolean
  onSave: (revision: LiftRevision) => void
  onCancel: () => void
  /** Whether leaving now would lose something. */
  onChanged: (isChanged: boolean) => void
}

/** Corrects a finished lifting workout: its name and times, and any set of any exercise. */
export const LiftEdit = ({ workout, isBusy, onSave, onCancel, onChanged }: LiftEditProps) => {
  const { data } = useFitnessStore()
  const now = useNow()
  const draft = useLiftDraft(
    workout,
    data.liftSets.filter((set) => set.workoutId === workout.id),
  )
  const [isAdding, setIsAdding] = useState(false)
  const [error, setError] = useState('')
  const { isChanged, times } = draft

  useEffect(() => onChanged(isChanged), [isChanged, onChanged])

  const addSet = (exercise: Exercise) =>
    draft.addSet(
      exercise,
      lastSetsFor(exercise.id, workout.id, data.liftSets, data.workouts).at(-1) ?? null,
    )

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft.name.trim()) return setError('Give the workout a name.')
    if (!draft.span) return setError('Fill in the date and times.')
    if (!isFinishedSpan(draft.span.startedAt, draft.span.endedAt, readNow())) {
      return setError('That time is still to come.')
    }
    setError('')
    if (draft.revision) onSave(draft.revision)
    else onCancel()
  }

  const setCard = (set: LiftSet, number: number, exercise: Exercise | undefined) => {
    const timed = exercise ? isTimed(exercise) : Boolean(set.durationSeconds)
    const isAdded = exercise ? isBodyweight(exercise) : false
    return (
      <div role="group" aria-label={`Change set ${number}`} className="flex flex-col gap-3">
        <SetSteppers
          key={set.id}
          timed={timed}
          isAdded={isAdded}
          stepKg={exercise?.stepKg ?? 2.5}
          value={{ ...set, durationSeconds: set.durationSeconds ?? 0 }}
          onChange={({ weightKg, reps, durationSeconds }) =>
            draft.changeSet(set.id, {
              weightKg,
              reps,
              durationSeconds: timed ? durationSeconds : null,
            })
          }
        />
        <EffortChips
          value={set.effort ?? null}
          before={effortFromBefore(set, data.liftSets)}
          onChange={(effort) => draft.changeSet(set.id, { effort })}
        />
        <div className="flex gap-2">
          <Button
            type="button"
            className="flex-1"
            variant="secondary"
            onClick={() => draft.openSet(null)}
          >
            Done
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label={`Delete set ${number}`}
            onClick={() => draft.removeSets([set.id])}
          >
            <Trash2Icon />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <form aria-label="Workout" noValidate onSubmit={save} className="flex flex-col gap-4">
        <label className={FIELD}>
          Name
          <Input
            value={draft.name}
            maxLength={60}
            onChange={(event) => draft.setName(event.target.value)}
          />
        </label>
        <label className={FIELD}>
          Date
          <Input
            type="date"
            max={toDayKey(now)}
            value={times.day}
            onChange={(event) => draft.setTimes({ ...times, day: event.target.value })}
          />
        </label>
        <div className="flex gap-3">
          <label className={FIELD}>
            Started
            <Input
              type="time"
              value={times.start}
              onChange={(event) => draft.setTimes({ ...times, start: event.target.value })}
            />
          </label>
          <label className={FIELD}>
            Finished
            <Input
              type="time"
              value={times.end}
              onChange={(event) => draft.setTimes({ ...times, end: event.target.value })}
            />
          </label>
        </div>
        {draft.groups.map(({ exerciseId, sets }) => {
          const exercise = data.exercises.find((e) => e.id === exerciseId)
          const name = exercise?.name ?? 'Exercise'
          const open = sets.find((set) => set.id === draft.openSetId)
          return (
            // No card: the sheet is narrow, and the steppers need the width.
            <section
              key={exerciseId}
              aria-label={name}
              className="flex flex-col gap-3 border-t pt-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="type-heading">{name}</h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${name}`}
                  onClick={() => draft.removeSets(sets.map((set) => set.id))}
                >
                  <Trash2Icon />
                </Button>
              </div>
              <SetChips
                done={sets}
                planned={0}
                editingId={draft.openSetId}
                isBodyweight={exercise ? isBodyweight(exercise) : false}
                onEdit={(set) => draft.openSet(draft.openSetId === set.id ? null : set.id)}
              />
              {open && setCard(open, sets.indexOf(open) + 1, exercise)}
              {exercise && (
                <Button type="button" variant="secondary" onClick={() => addSet(exercise)}>
                  <PlusIcon />
                  Add set
                </Button>
              )}
            </section>
          )
        })}
        {draft.removedCount > 0 && (
          <div role="status" className="flex items-center justify-between gap-2 type-caption">
            <span>
              {draft.removedCount === 1 ? 'Set removed.' : `${draft.removedCount} sets removed.`}
            </span>
            <Button type="button" variant="ghost" onClick={draft.undoRemove}>
              Undo
            </Button>
          </div>
        )}
        <Button type="button" variant="secondary" size="block" onClick={() => setIsAdding(true)}>
          <PlusIcon />
          Add exercise
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="block" disabled={isBusy}>
          Save changes
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </form>
      {/* Outside the form: its own form's submit would otherwise reach this one through React. */}
      <AddExerciseSheet
        open={isAdding}
        excludeIds={draft.groups.map((group) => group.exerciseId)}
        onPick={addSet}
        onClose={() => setIsAdding(false)}
      />
    </>
  )
}
