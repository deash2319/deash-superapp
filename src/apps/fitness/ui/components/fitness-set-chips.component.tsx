import type { LiftSet } from '../../domain/fitness-workout.entity'

type SetChipsProps = { done: readonly LiftSet[]; planned: number }

/** Done sets filled in lime with weight and reps, planned ones outlined, as in the design. */
export const SetChips = ({ done, planned }: SetChipsProps) => {
  const count = Math.max(planned, done.length)
  if (count === 0) return null
  return (
    <ol aria-label="Sets" className="flex flex-wrap gap-2">
      {Array.from({ length: count }, (_, index) => {
        const set = done[index]
        return set ? (
          <li
            key={set.id}
            className="rounded-md bg-(--fitness-done) px-3 py-2 text-sm font-bold text-(--fitness-on-done) tabular-nums"
          >
            <span className="sr-only">Set {index + 1} done: </span>
            {set.weightKg} × {set.reps}
          </li>
        ) : (
          <li
            key={`planned-${index}`}
            className="rounded-md border border-dashed border-(--fitness-planned) px-3 py-2 text-sm text-muted-foreground"
          >
            Set {index + 1}
          </li>
        )
      })}
    </ol>
  )
}
