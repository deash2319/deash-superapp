import { useMemo, useState } from 'react'
import { tooSoreMuscles } from '../../domain/fitness-body-entry.entity'
import { coachLifts } from '../../domain/fitness-coach-lifts.entity'
import { toDayKey } from '../../domain/fitness-day.entity'
import type { Exercise } from '../../domain/fitness-exercise.entity'
import {
  addIn,
  bankFor,
  nextMonday,
  swapIn,
  weighAll,
  type LoomContext,
} from '../../domain/fitness-loom.entity'
import type { Routine, RoutineDay } from '../../domain/fitness-routine.entity'
import { setsOf } from '../../domain/fitness-workout.entity'
import type { RoutinePreview } from '../../server/fitness.container'
import { newLiftKeys } from '../components/fitness-new-lifts-note.component'
import { useNow } from './use-fitness-now.hook'
import { useFitnessStore } from './use-fitness-store.hook'

/** The plan being changed: the coach's draft, or the current routine to start from. */
type Draft = { routine: Routine; removed: RoutinePreview['removed'] }

/**
 * A week being planned on the laptop. Every change is kept in a list, so Undo steps back through
 * them, and nothing is saved until it is started. Weights are always the app's own.
 */
export const useFitnessLoom = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  /** Library lifts not on the list yet, each keeping one id for as long as this page is open. */
  const [libraryIds] = useState(() => new Map<string, string>())
  const [asked, setAsked] = useState<Draft | null>(null)
  const [changes, setChanges] = useState<RoutineDay[][]>([])

  const { exercises: known } = data
  const all = useMemo(() => {
    const ids = new Set(known.map((exercise) => exercise.id))
    const library = coachLifts(known, [], () => '')
      .lifts.filter((lift) => !ids.has(lift.id))
      .map((lift): Exercise => {
        const key = lift.libraryKey ?? lift.name
        const id = libraryIds.get(key) ?? crypto.randomUUID()
        libraryIds.set(key, id)
        return { ...lift, id }
      })
    return [...known, ...library]
  }, [known, libraryIds])

  const base = asked ?? (data.routine && { routine: data.routine, removed: [] })
  const context: LoomContext = {
    exercises: all,
    workouts: data.workouts,
    sets: setsOf(data.liftSets, data.workouts),
    maxes: data.repMaxes,
    injuries: data.injuries,
    tooSore: tooSoreMuscles(data.bodyEntries, toDayKey(now)),
    routine: data.routine,
    goal: base?.routine.goal ?? 'general',
  }
  const drafted = base ? weighAll(base.routine.days, context) : []
  const days = changes.at(-1) ?? drafted
  const exerciseOf = (id: string) => all.find((exercise) => exercise.id === id) ?? null

  const change = (next: RoutineDay[]) => setChanges([...changes, next])
  const editDay = (dayId: string, edit: (day: RoutineDay) => RoutineDay) =>
    change(days.map((day) => (day.id === dayId ? edit(day) : day)))

  /** What a place would hold with another lift in it, without putting it there. */
  const tryIn = (placeId: string, exerciseId: string) => {
    const planned = days.flatMap((day) => day.exercises).find((one) => one.id === placeId)
    const exercise = exerciseOf(exerciseId)
    if (!planned || !exercise) return null
    // Back to what was drafted there: its own reps and note, as if it had never moved.
    const original = drafted.flatMap((day) => day.exercises).find((one) => one.id === placeId)
    if (original?.exerciseId === exerciseId) return original
    return swapIn(planned, exercise, context)
  }

  const newLifts = newLiftKeys(
    all.filter(
      (exercise) =>
        !known.some((one) => one.id === exercise.id) &&
        days.some((day) => day.exercises.some((one) => one.exerciseId === exercise.id)),
    ),
  )

  return {
    context,
    exerciseOf,
    days,
    bank: bankFor(days, context),
    /** The coach wrote what this started from, and why. */
    isFromCoach: asked !== null,
    routine: base?.routine ?? null,
    removed: base?.removed ?? [],
    isChanged: changes.length > 0,
    tryIn,
    swap: (placeId: string, exerciseId: string) => {
      const next = tryIn(placeId, exerciseId)
      if (!next) return
      change(
        days.map((day) => ({
          ...day,
          exercises: day.exercises.map((one) => (one.id === placeId ? next : one)),
        })),
      )
    },
    remove: (placeId: string) =>
      change(
        days.map((day) => ({
          ...day,
          exercises: day.exercises.filter((one) => one.id !== placeId),
        })),
      ),
    add: (dayId: string, exerciseId: string) => {
      const exercise = exerciseOf(exerciseId)
      if (!exercise) return
      editDay(dayId, (day) => ({
        ...day,
        exercises: [...day.exercises, addIn(crypto.randomUUID(), exercise, context)],
      }))
    },
    undo: changes.length > 0 ? () => setChanges(changes.slice(0, -1)) : null,
    /** Starts from the coach's draft, with its new lifts under the ids this page uses. */
    load: ({ routine, newLifts: lifts, removed }: RoutinePreview) => {
      const idFor = new Map(
        lifts.map((lift) => [lift.id, libraryIds.get(lift.libraryKey ?? '') ?? lift.id]),
      )
      setChanges([])
      setAsked({
        removed,
        routine: {
          ...routine,
          days: routine.days.map((day) => ({
            ...day,
            exercises: day.exercises.map((one) => ({
              ...one,
              exerciseId: idFor.get(one.exerciseId) ?? one.exerciseId,
            })),
          })),
        },
      })
    },
    /** Back to the current routine. */
    reset: () => {
      setChanges([])
      setAsked(null)
    },
    startsOn: nextMonday(now),
    /** The plan as a routine of its own, to save. Null while a day is empty. */
    toSave: (): { routine: Routine; newLifts: typeof newLifts } | null => {
      if (!base || days.length === 0 || days.some((day) => day.exercises.length === 0)) return null
      return {
        newLifts,
        routine: {
          ...base.routine,
          id: crypto.randomUUID(),
          startedOn: nextMonday(now),
          isActive: false,
          // Its own days, so the routine it came from keeps what was done on them.
          days: days.map((day) => ({
            ...day,
            id: crypto.randomUUID(),
            exercises: day.exercises.map((one) => ({ ...one, id: crypto.randomUUID() })),
          })),
        },
      }
    },
  }
}

export type FitnessLoom = ReturnType<typeof useFitnessLoom>
