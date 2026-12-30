import type { Exercise } from '../../domain/fitness-exercise.entity'

/** The new lifts of a preview as the server wants them back: the id the plan gave, and the key. */
export const newLiftKeys = (lifts: readonly Exercise[]) =>
  lifts.flatMap(({ id, libraryKey }) => (libraryKey ? [{ id, libraryKey }] : []))

/** Says which lifts a coach's plan would add to the exercise list. */
export const NewLiftsNote = ({ lifts }: { lifts: readonly Exercise[] }) =>
  lifts.length === 0 ? null : (
    <p className="type-caption">
      New to your list: {lifts.map((lift) => lift.name).join(', ')}. Using this adds them.
    </p>
  )
