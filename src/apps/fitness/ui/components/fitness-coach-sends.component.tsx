'use client'

import { FeelingSwatch } from '@/lib/body/body-map'
import { BODY_FEELING_LABELS, BODY_PART_LABELS, partName } from '@/lib/body/body-marks'
import { usableFeelings } from '../../domain/fitness-body-entry.entity'
import { dayLabel, toDayKey } from '../../domain/fitness-day.entity'
import { injuryName, isActiveInjury } from '../../domain/fitness-injury.entity'
import { muscleWork } from '../../domain/fitness-muscle-work.entity'
import { setsOf } from '../../domain/fitness-workout.entity'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

type CoachSendsProps = { sendFeelings: boolean; onSendFeelings: (send: boolean) => void }

const ROW = 'flex items-center gap-2.5 text-sm'

/** What the coach is told about the body, before asking, with a switch to keep feelings back. */
export const CoachSends = ({ sendFeelings, onSendFeelings }: CoachSendsProps) => {
  const { data } = useFitnessStore()
  const now = useNow()
  const today = toDayKey(now)
  const usable = usableFeelings(data.bodyEntries, today)
  const trained = [
    ...muscleWork(
      {
        workouts: data.workouts,
        sets: setsOf(data.liftSets, data.workouts),
        exercises: data.exercises,
      },
      today,
    ),
  ]
    .filter(([, work]) => work.sets > 0)
    .toSorted(([, a], [, b]) => b.sets - a.sets)
  const injuries = data.injuries.filter(isActiveInjury)

  return (
    <details className="rounded-md border p-3">
      <summary className="cursor-pointer text-sm font-medium">
        What the coach is told about your body
      </summary>
      <div className="mt-3 flex flex-col gap-4">
        <section aria-label="How you feel" className="flex flex-col gap-1.5">
          {usable ? (
            <>
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
                How you felt,{' '}
                {dayLabel(new Date(`${usable.entry.feltOn}T12:00`), now).toLowerCase()}
                <input
                  type="checkbox"
                  role="switch"
                  checked={sendFeelings}
                  onChange={(event) => onSendFeelings(event.target.checked)}
                  className="size-5 accent-primary"
                />
              </label>
              {sendFeelings && usable.entry.marks.length === 0 && (
                <p className="type-caption">Everything felt normal.</p>
              )}
              {sendFeelings &&
                usable.entry.marks.map(({ part, side, feeling }) => (
                  <p key={`${part}-${side}`} className={ROW}>
                    <FeelingSwatch feeling={feeling} />
                    <span className="flex-1">{partName(part, side)}</span>
                    <span className="type-caption">
                      {BODY_FEELING_LABELS[feeling].toLowerCase()}
                    </span>
                  </p>
                ))}
            </>
          ) : (
            <p className="type-caption">
              No entry from the last three days, so nothing about how you feel is sent.
            </p>
          )}
        </section>
        <section aria-label="What you trained" className="flex flex-col gap-1.5">
          <h3 className="text-sm font-medium">What you trained, 7 days</h3>
          {trained.length === 0 && <p className="type-caption">No sets logged.</p>}
          {trained.map(([muscle, work]) => (
            <p key={muscle} className={ROW}>
              <span className="flex-1">{BODY_PART_LABELS[muscle]}</span>
              <span className="type-caption">
                {work.sets} {work.sets === 1 ? 'set' : 'sets'}
                {work.wentUp && ', weight up'}
              </span>
            </p>
          ))}
        </section>
        {injuries.length > 0 && (
          <section aria-label="Injuries" className="flex flex-col gap-1.5">
            <h3 className="text-sm font-medium">Injuries</h3>
            {injuries.map((injury) => (
              <p key={injury.id} className={ROW}>
                <FeelingSwatch feeling="hurts" />
                <span className="flex-1">{injuryName(injury)}</span>
                <span className="type-caption">{injury.level}</span>
              </p>
            ))}
          </section>
        )}
      </div>
    </details>
  )
}
