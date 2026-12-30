import { Button } from '@/lib/ui/button'
import {
  SET_EFFORT_HINTS,
  SET_EFFORT_LABELS,
  SET_EFFORTS,
  type SetEffort,
} from '../../domain/fitness.constants'

type EffortChipsProps = {
  value: SetEffort | null
  /** What a blank answer counts as: the effort of a set like it before, if one was said. */
  before: SetEffort | null
  onChange: (effort: SetEffort | null) => void
}

/** How hard a set was, for whoever wants to say; tapping the picked one clears it. */
export const EffortChips = ({ value, before, onChange }: EffortChipsProps) => {
  const hint = value
    ? SET_EFFORT_HINTS[value]
    : before
      ? `Left blank: ${SET_EFFORT_LABELS[before]}, like last time.`
      : ''
  return (
    <div role="group" aria-label="How hard (optional)" className="flex flex-col gap-1.5">
      <span className="type-caption">How hard (optional)</span>
      <div className="flex gap-2">
        {SET_EFFORTS.map((effort) => (
          <Button
            key={effort}
            type="button"
            variant={value === effort ? 'primary' : 'secondary'}
            aria-pressed={value === effort}
            className="flex-1 px-2 text-sm"
            onClick={() => onChange(value === effort ? null : effort)}
          >
            {SET_EFFORT_LABELS[effort]}
          </Button>
        ))}
      </div>
      {hint && <span className="type-caption">{hint}</span>}
    </div>
  )
}
