import { z } from 'zod'
import type { SetEffort } from './fitness.constants'
import { liftSetInputSchema, type LiftSet } from './fitness-workout.entity'

/**
 * A change to a set, made on the phone at once and sent to the database in the background, so
 * logging never waits on the gym's signal. Kept in order: a set is logged before it is changed.
 */
export type SetChange =
  | { kind: 'log'; set: LiftSet }
  | {
      kind: 'update'
      id: string
      weightKg: number
      reps: number
      durationSeconds?: number | null
      effort?: SetEffort | null
    }
  | { kind: 'delete'; id: string }

/**
 * Why changes wait on the phone: it cannot reach the database, the person is signed out, or the
 * server keeps failing on one of them.
 */
export type SetTrouble = 'offline' | 'signed-out' | 'refused'

/** The set a change is about. */
export const changedSetId = (change: SetChange) =>
  change.kind === 'log' ? change.set.id : change.id

const weightAndReps = liftSetInputSchema.pick({
  weightKg: true,
  reps: true,
  durationSeconds: true,
  effort: true,
})

/** How queued changes are kept in the phone's storage; dates come back from text. */
export const setChangesSchema = z.array(
  z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('log'),
      set: z.object({
        id: z.string().min(1),
        workoutId: z.string().min(1),
        exerciseId: z.string().min(1),
        setNo: z.number().int().min(1),
        ...weightAndReps.shape,
        doneAt: z.coerce.date<Date | string>(),
      }),
    }),
    z.object({ kind: z.literal('update'), id: z.string().min(1), ...weightAndReps.shape }),
    z.object({ kind: z.literal('delete'), id: z.string().min(1) }),
  ]),
)

/** What an update changes; the hold and the effort only when the change carries them. */
const measuresOf = (change: Extract<SetChange, { kind: 'update' }>) => ({
  weightKg: change.weightKg,
  reps: change.reps,
  ...(change.durationSeconds !== undefined ? { durationSeconds: change.durationSeconds } : {}),
  ...(change.effort !== undefined ? { effort: change.effort } : {}),
})

const isLogOf = (id: string) => (change: SetChange) => change.kind === 'log' && change.set.id === id

/**
 * Adds a change to the queue, folding it into what is still waiting so less is sent: changing a
 * set not sent yet changes what will be logged, deleting one drops it, and a second change to a
 * set replaces the first.
 */
export const queueSetChange = (queue: readonly SetChange[], change: SetChange): SetChange[] => {
  if (change.kind === 'log') return [...queue, change]
  const waiting = queue.find(isLogOf(change.id))
  if (waiting?.kind === 'log') {
    if (change.kind === 'delete') {
      return queue.filter(
        (item) => !isLogOf(change.id)(item) && !('id' in item && item.id === change.id),
      )
    }
    const set = { ...waiting.set, ...measuresOf(change) }
    return queue.map((item) => (isLogOf(change.id)(item) ? { kind: 'log', set } : item))
  }
  const others = queue.filter((item) => item.kind === 'log' || item.id !== change.id)
  return [...others, change]
}

/**
 * Lets the other sets go before the first one, which keeps failing. Everything about that set
 * moves back together, so it is still logged before it is changed.
 */
export const stepPast = (queue: readonly SetChange[]): SetChange[] => {
  const [head] = queue
  if (!head) return []
  const isStuck = (change: SetChange) => changedSetId(change) === changedSetId(head)
  return [...queue.filter((change) => !isStuck(change)), ...queue.filter(isStuck)]
}

/**
 * The sets as they will be once the queue is sent, so the screen shows every change at once.
 * A logged set already saved (a refresh came back before the queue emptied) is not doubled.
 */
export const applySetChanges = (sets: readonly LiftSet[], queue: readonly SetChange[]) =>
  queue.reduce<LiftSet[]>(
    (current, change) => {
      if (change.kind === 'log') {
        return current.some((set) => set.id === change.set.id) ? current : [...current, change.set]
      }
      if (change.kind === 'delete') return current.filter((set) => set.id !== change.id)
      return current.map((set) => (set.id === change.id ? { ...set, ...measuresOf(change) } : set))
    },
    [...sets],
  )

/** The number the next set of an exercise in a workout takes. */
export const nextSetNo = (sets: readonly LiftSet[], workoutId: string, exerciseId: string) =>
  Math.max(
    0,
    ...sets
      .filter((set) => set.workoutId === workoutId && set.exerciseId === exerciseId)
      .map((set) => set.setNo),
  ) + 1
