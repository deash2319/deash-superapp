import { TriangleAlertIcon } from 'lucide-react'
import type { Exercise } from '../../domain/fitness-exercise.entity'
import { injuryLimitFor, type Injury } from '../../domain/fitness-injury.entity'
import { INJURY_AREA_LABELS } from '../../domain/fitness.constants'

type InjuryChipProps = { exercise: Pick<Exercise, 'loadedAreas'>; injuries: readonly Injury[] }

/** Warns when an exercise loads an area the person has marked as injured. */
export const InjuryChip = ({ exercise, injuries }: InjuryChipProps) => {
  const limit = injuryLimitFor(exercise, injuries)
  if (!limit) return null
  const areas = limit.areas.map((area) => INJURY_AREA_LABELS[area].toLowerCase()).join(', ')
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-(--fitness-warn)/15 px-2 py-0.5 text-xs font-medium text-(--fitness-warn)">
      <TriangleAlertIcon aria-hidden className="size-3.5" />
      {limit.level === 'avoid' ? `Avoid: ${areas}` : `Go easy: ${areas}`}
    </span>
  )
}
