import { MAX_HOLD_SECONDS } from '../../domain/fitness.constants'
import { Stepper } from './fitness-stepper.component'

const HOLD_STEP_SECONDS = 5

/** What a set's steppers hold; a hold uses only the seconds. */
export type SetValue = { weightKg: number; reps: number; durationSeconds: number }

type SetSteppersProps = {
  /** A hold: seconds in place of weight and reps. */
  timed: boolean
  stepKg: number
  value: SetValue
  onChange: (value: SetValue) => void
}

/** The big steppers for one set: weight and reps, or the time held. */
export const SetSteppers = ({ timed, stepKg, value, onChange }: SetSteppersProps) => (
  <div className="flex gap-3">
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
      <>
        <Stepper
          label="Weight"
          unit="kg"
          value={value.weightKg}
          step={stepKg}
          max={500}
          onChange={(weightKg) => onChange({ ...value, weightKg })}
        />
        <Stepper
          label="Reps"
          whole
          value={value.reps}
          step={1}
          max={100}
          onChange={(reps) => onChange({ ...value, reps })}
        />
      </>
    )}
  </div>
)
