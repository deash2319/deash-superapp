'use client'

import { PlusIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import type { FeedbackScreen } from '@/lib/feedback/feedback-screen'
import { Button } from '@/lib/ui/button'
import { ListRow } from '@/lib/ui/list-row'
import { latestBodyWeight } from '../../domain/fitness-body-weight.entity'
import { toDayKey } from '../../domain/fitness-day.entity'
import { isActiveInjury, type Injury } from '../../domain/fitness-injury.entity'
import { estimateOneRepMax } from '../../domain/fitness-rep-max.entity'
import { BODY_AREA_LABELS } from '../../domain/fitness.constants'
import { BodyWeightSheet } from '../components/fitness-body-weight-sheet.component'
import {
  InjurySheet,
  LEVEL_LABELS,
  SIDE_LABELS,
  type InjuryTarget,
} from '../components/fitness-injury-sheet.component'
import { NotMedicalAdvice } from '../components/fitness-not-medical.component'
import { RepMaxSheet, type RepMaxTarget } from '../components/fitness-rep-max-sheet.component'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

/** The four tabs a feedback note can be about. */
const FEEDBACK_SCREENS: FeedbackScreen[] = [
  { path: '/fitness', label: 'Today' },
  { path: '/fitness/history', label: 'History' },
  { path: '/fitness/plan', label: 'Plan' },
  { path: '/fitness/me', label: 'Me' },
]

/** "Left shoulder", or "Lower back (both sides)". */
export const injuryName = (injury: Pick<Injury, 'area' | 'side'>) => {
  const area = BODY_AREA_LABELS[injury.area]
  return injury.side === 'both'
    ? `${area} (both sides)`
    : `${SIDE_LABELS[injury.side]} ${area.toLowerCase()}`
}

type SectionProps = { title: string; action: ReactNode; children: ReactNode }

const Section = ({ title, action, children }: SectionProps) => (
  <section aria-label={title} className="flex flex-col gap-2">
    <div className="flex items-center justify-between gap-2">
      <h2 className="type-heading">{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="secondary" onClick={onClick}>
    <PlusIcon />
    {label}
  </Button>
)

/** Body weight, 3-rep maxes and injuries: what the coach and the calorie figures work from. */
export const FitnessMeScreen = () => {
  const { data, restart } = useFitnessStore()
  const now = useNow()
  const today = toDayKey(now)
  const [isWeighing, setIsWeighing] = useState(false)
  const [maxTarget, setMaxTarget] = useState<RepMaxTarget | null>(null)
  const [injuryTarget, setInjuryTarget] = useState<InjuryTarget | null>(null)

  const weight = latestBodyWeight(data.bodyWeights)
  const nameOf = (id: string) => data.exercises.find((e) => e.id === id)?.name ?? 'Exercise'
  const maxes = [...data.repMaxes].sort((a, b) =>
    nameOf(a.exerciseId).localeCompare(nameOf(b.exerciseId)),
  )
  const injuries = [...data.injuries].sort(
    (a, b) => Number(isActiveInjury(b)) - Number(isActiveInjury(a)),
  )

  return (
    <div className="flex flex-col gap-6">
      <h1 className="type-title">Me</h1>

      <Section
        title="Body weight"
        action={<AddButton label="Log" onClick={() => setIsWeighing(true)} />}
      >
        <p>
          {weight ? (
            <>
              <span className="text-2xl font-bold tabular-nums">{weight.weightKg} kg</span>{' '}
              <span className="type-caption">on {weight.measuredOn}</span>
            </>
          ) : (
            <span className="type-caption">Add your weight so calories can be estimated.</span>
          )}
        </p>
      </Section>

      <Section
        title="3-rep maxes"
        action={
          <AddButton
            label="Add"
            onClick={() => setMaxTarget({ id: null, draft: { testedOn: today } })}
          />
        }
      >
        {maxes.length === 0 ? (
          <p className="type-caption">Add a few so routines can set your weights.</p>
        ) : (
          <ul className="-mx-5 flex flex-col divide-y">
            {maxes.map((max) => (
              <li key={max.id}>
                <ListRow
                  asChild
                  title={nameOf(max.exerciseId)}
                  subtitle={`Tested ${max.testedOn} · about ${Math.round(estimateOneRepMax(max))} kg for one`}
                  trailing={
                    <span className="font-bold tabular-nums">
                      {max.weightKg} kg × {max.reps}
                    </span>
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setMaxTarget({
                        id: max.id,
                        draft: {
                          exerciseId: max.exerciseId,
                          reps: max.reps,
                          weightKg: max.weightKg,
                          testedOn: max.testedOn,
                        },
                      })
                    }
                  />
                </ListRow>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Injuries"
        action={
          <AddButton
            label="Add"
            onClick={() =>
              setInjuryTarget({
                id: null,
                draft: {
                  area: 'shoulder',
                  side: 'left',
                  level: 'careful',
                  note: '',
                  startedOn: today,
                  healedOn: null,
                },
              })
            }
          />
        }
      >
        {injuries.length === 0 ? (
          <p className="type-caption">None recorded.</p>
        ) : (
          <ul className="-mx-5 flex flex-col divide-y">
            {injuries.map((injury) => (
              <li key={injury.id}>
                <ListRow
                  asChild
                  title={injuryName(injury)}
                  subtitle={
                    isActiveInjury(injury)
                      ? [LEVEL_LABELS[injury.level].title, injury.note].filter(Boolean).join(' · ')
                      : `Healed ${injury.healedOn}`
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setInjuryTarget({
                        id: injury.id,
                        draft: {
                          area: injury.area,
                          side: injury.side,
                          level: injury.level,
                          note: injury.note,
                          startedOn: injury.startedOn,
                          healedOn: injury.healedOn,
                        },
                      })
                    }
                  />
                </ListRow>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <NotMedicalAdvice />

      <FeedbackEntry appSlug="fitness" screens={FEEDBACK_SCREENS} />

      <Section title="Sample data" action={null}>
        <p className="type-caption">
          The Gym app runs on made-up training in this browser until it is connected to the
          database. Nothing here is saved.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => restart('sample')}>
            Reset sample data
          </Button>
          <Button variant="ghost" onClick={() => restart('empty')}>
            Start with nothing
          </Button>
        </div>
      </Section>

      <BodyWeightSheet
        open={isWeighing}
        today={today}
        lastKg={weight?.weightKg ?? null}
        onClose={() => setIsWeighing(false)}
      />
      <RepMaxSheet target={maxTarget} onClose={() => setMaxTarget(null)} />
      <InjurySheet target={injuryTarget} onClose={() => setInjuryTarget(null)} />
    </div>
  )
}
