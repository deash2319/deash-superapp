import { setText, type LiftSet } from '../../domain/fitness-workout.entity'

type SetChipsProps = {
  done: readonly LiftSet[]
  planned: number
  /** Tapping a done set opens it to change its weight or reps. */
  onEdit?: (set: LiftSet) => void
  /** The set being changed, shown pressed. */
  editingId?: string | null
  /** The body is the load: sets read "8 reps" or "+10 kg × 8". */
  isBodyweight?: boolean
}

/**
 * Done sets filled in lime with weight and reps (or seconds held), planned ones outlined, as in
 * the design.
 */
export const SetChips = ({
  done,
  planned,
  onEdit,
  editingId = null,
  isBodyweight = false,
}: SetChipsProps) => {
  const count = Math.max(planned, done.length)
  if (count === 0) return null
  return (
    <ol aria-label="Sets" className="flex flex-wrap gap-2">
      {Array.from({ length: count }, (_, index) => {
        const set = done[index]
        return set ? (
          <li key={set.id}>
            <button
              type="button"
              onClick={() => onEdit?.(set)}
              aria-pressed={editingId === set.id}
              aria-label={`Set ${index + 1}: ${set.durationSeconds || isBodyweight ? setText(set, isBodyweight) : `${set.weightKg} kg × ${set.reps}`}. Change`}
              className="min-h-11 rounded-md bg-(--fitness-done) px-3 py-2 text-sm font-bold text-(--fitness-on-done) tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-3 aria-pressed:ring-(--fitness-accent-text)"
            >
              {setText(set, isBodyweight)}
            </button>
          </li>
        ) : (
          <li
            key={`planned-${index}`}
            className="flex min-h-11 items-center rounded-md border border-dashed border-(--fitness-planned) px-3 text-sm text-muted-foreground"
          >
            Set {index + 1}
          </li>
        )
      })}
    </ol>
  )
}
