import { MAX_HOLD_SECONDS } from '../../domain/fitness.constants'
import { Stepper } from './fitness-stepper.component'

const HOLD_STEP_SECONDS = 5

/** What a set's steppers hold; a hold uses the seconds in place of reps. */
export type SetValue = { weightKg: number; reps: number; durationSeconds: number }

type SetSteppersProps = {
  /** A hold: seconds in place of reps. */
  timed: boolean
  /** The body is the load, so the weight is what was added to it. Always so for a hold. */
  isAdded?: boolean
  stepKg: number
  value: SetValue
  onChange: (value: SetValue) => void
}

/** The big steppers for one set: its weight, and its reps or the time held. */
export const SetSteppers = ({
  timed,
  isAdded = false,
  stepKg,
  value,
  onChange,
}: SetSteppersProps) => (
  <div className="flex gap-3">
    <Stepper
      label={timed || isAdded ? 'Added weight' : 'Weight'}
      unit="kg"
      value={value.weightKg}
      step={stepKg}
      max={500}
      onChange={(weightKg) => onChange({ ...value, weightKg })}
    />
    {timed ? (
      <Stepper
        label="Time"
        unit="s"
        value={value.durationSeconds}
        step={HOLD_STEP_SECONDS}
        min={HOLD_STEP_SECONDS}
        max={MAX_HOLD_SECONDS}
        whole
        onChange={(durationSeconds) => onChange({ ...value, durationSeconds })}
      />
    ) : (
      <Stepper
        label="Reps"
        whole
        value={value.reps}
        step={1}
        max={100}
        onChange={(reps) => onChange({ ...value, reps })}
      />
    )}
  </div>
)
