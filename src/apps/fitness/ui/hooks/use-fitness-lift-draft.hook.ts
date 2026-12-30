import { useState } from 'react'
import {
  liftRevision,
  newLiftSet,
  revisedTimes,
  timeFieldsOf,
  type SetExercise,
  type TimeFields,
} from '../../domain/fitness-revision.entity'
import { nextSetNo } from '../../domain/fitness-set-queue.entity'
import type { LiftSet, Workout } from '../../domain/fitness-workout.entity'

const byDone = (a: LiftSet, b: LiftSet) =>
  a.doneAt.getTime() - b.doneAt.getTime() || a.setNo - b.setNo

/** The sets by exercise, exercises in the order they were first done. */
const groupsOf = (sets: readonly LiftSet[]) => {
  const ids = [...new Set(sets.toSorted(byDone).map((set) => set.exerciseId))]
  return ids.map((exerciseId) => ({
    exerciseId,
    sets: sets.filter((set) => set.exerciseId === exerciseId).toSorted((a, b) => a.setNo - b.setNo),
  }))
}

/**
 * A finished lifting workout being corrected. Everything stays here until it is saved in one go,
 * so leaving without saving changes nothing.
 */
export const useLiftDraft = (workout: Workout, saved: readonly LiftSet[]) => {
  // What it looked like when opened: a refresh behind the form must not move it.
  const [before] = useState(saved)
  const [sets, setSets] = useState<readonly LiftSet[]>(saved)
  const [name, setName] = useState(workout.name)
  const [times, setTimes] = useState<TimeFields>(() => timeFieldsOf(workout))
  const [openSetId, openSet] = useState<string | null>(null)
  const [removed, setRemoved] = useState<readonly LiftSet[]>([])

  const span = revisedTimes(workout, times)
  const revision = span ? liftRevision(workout, before, { name, ...span, sets }) : null

  const addSet = (exercise: SetExercise, lastTime: LiftSet | null) => {
    const blank = {
      id: crypto.randomUUID(),
      workoutId: workout.id,
      setNo: nextSetNo(sets, workout.id, exercise.id),
      doneAt: workout.endedAt ?? workout.startedAt,
    }
    const previous = groupsOf(sets)
      .find((group) => group.exerciseId === exercise.id)
      ?.sets.at(-1)
    setSets([...sets, newLiftSet(blank, exercise, previous ?? lastTime)])
    openSet(blank.id)
  }

  const changeSet = (
    id: string,
    value: Partial<Pick<LiftSet, 'weightKg' | 'reps' | 'durationSeconds' | 'effort'>>,
  ) => setSets(sets.map((set) => (set.id === id ? { ...set, ...value } : set)))

  const removeSets = (ids: readonly string[]) => {
    setRemoved(sets.filter((set) => ids.includes(set.id)))
    setSets(sets.filter((set) => !ids.includes(set.id)))
    openSet(null)
  }

  /** Puts back what was taken out last. */
  const undoRemove = () => {
    setSets([...sets, ...removed])
    setRemoved([])
  }

  return {
    groups: groupsOf(sets),
    name,
    setName,
    times,
    setTimes,
    /** The start and end the time fields say, or null while one is empty. */
    span,
    openSetId,
    openSet,
    addSet,
    changeSet,
    removeSets,
    undoRemove,
    removedCount: removed.length,
    /** What to save, or null when nothing differs (or the times are not filled in). */
    revision,
    isChanged: revision !== null || span === null,
  }
}
