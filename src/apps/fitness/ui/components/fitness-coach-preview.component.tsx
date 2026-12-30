import type { Exercise } from '../../domain/fitness-exercise.entity'
import type { Injury } from '../../domain/fitness-injury.entity'
import type { RoutinePreview } from '../../server/fitness.container'
import { NewLiftsNote } from './fitness-new-lifts-note.component'
import { NotMedicalAdvice } from './fitness-not-medical.component'
import { RoutineDays } from './fitness-routine-days.component'

type CoachPreviewProps = {
  preview: RoutinePreview
  exercises: readonly Exercise[]
  injuries: readonly Injury[]
}

/** What the coach planned, before it is used: the days, what was left out and why. */
export const CoachPreview = ({ preview, exercises, injuries }: CoachPreviewProps) => (
  <>
    <section aria-label="Preview" className="flex flex-col gap-2">
      {preview.routine.days.some((day) => day.name !== preview.routine.name) && (
        <h2 className="type-heading">{preview.routine.name}</h2>
      )}
      <p>{preview.routine.summary}</p>
    </section>
    <RoutineDays
      days={preview.routine.days}
      exercises={[...exercises, ...preview.newLifts]}
      injuries={injuries}
    />
    {preview.removed.length > 0 && (
      <section aria-label="Left out" className="flex flex-col gap-1">
        <h2 className="type-heading">Left out</h2>
        <ul className="flex flex-col gap-1 type-caption">
          {preview.removed.map((removed) => (
            <li key={removed.exerciseKey}>
              {removed.name}: {removed.reason}
            </li>
          ))}
        </ul>
      </section>
    )}
    <NewLiftsNote lifts={preview.newLifts} />
    <NotMedicalAdvice />
  </>
)
