'use client'

import { PlusIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import type { FeedbackScreen } from '@/lib/feedback/feedback-screen'
import { PushEntry } from '@/lib/push/push-entry'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { ListRow } from '@/lib/ui/list-row'
import { latestBodyWeight } from '../../domain/fitness-body-weight.entity'
import { bestLines, threeRepBest } from '../../domain/fitness-bests.entity'
import { toDayKey } from '../../domain/fitness-day.entity'
import { isBodyweight, isTimed } from '../../domain/fitness-exercise.entity'
import { isActiveInjury, type Injury } from '../../domain/fitness-injury.entity'
import { BODY_AREA_LABELS } from '../../domain/fitness.constants'
import { sendRestTestAction } from '../../server/fitness.actions'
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
  const { data } = useFitnessStore()
  const now = useNow()
  const today = toDayKey(now)
  const [isWeighing, setIsWeighing] = useState(false)
  const [maxTarget, setMaxTarget] = useState<RepMaxTarget | null>(null)
  const [injuryTarget, setInjuryTarget] = useState<InjuryTarget | null>(null)

  const weight = latestBodyWeight(data.bodyWeights)
  // Every lift with something to show, typed in or logged; the overview is already by name.
  const lifts = data.exercises.filter((exercise) => !isTimed(exercise) && !isBodyweight(exercise))
  const maxes = lifts.flatMap((exercise) => {
    const standing = threeRepBest(exercise.id, data.liftSets, data.repMaxes)
    return standing ? [{ exercise, ...standing }] : []
  })
  const others = data.exercises.flatMap((exercise) => {
    if (lifts.includes(exercise)) return []
    const lines = bestLines(exercise, data.liftSets)
    return lines.length > 0 ? [{ exercise, lines }] : []
  })
  const injuries = [...data.injuries].sort(
    (a, b) => Number(isActiveInjury(b)) - Number(isActiveInjury(a)),
  )

  return (
    <GlassPanel className="flex flex-col gap-6">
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
        {maxes.length + others.length === 0 ? (
          <p className="type-caption">
            These fill in from the sets you log. Add one to start sooner.
          </p>
        ) : (
          <ul className="-mx-5 flex flex-col divide-y">
            {maxes.map(({ exercise, best, estimateKg, typed }) => (
              <li key={exercise.id}>
                <ListRow
                  asChild
                  title={exercise.name}
                  subtitle={[
                    best ? `Best on ${best.on}` : 'No set of 3 yet',
                    `about ${estimateKg} kg now`,
                  ].join(' · ')}
                  trailing={
                    <span className="font-bold tabular-nums">
                      {best ? `${best.weightKg} kg` : `~${estimateKg} kg`}
                    </span>
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setMaxTarget({
                        id: typed?.id ?? null,
                        draft: typed
                          ? {
                              exerciseId: typed.exerciseId,
                              reps: typed.reps,
                              weightKg: typed.weightKg,
                              testedOn: typed.testedOn,
                            }
                          : { exerciseId: exercise.id, testedOn: today },
                      })
                    }
                  />
                </ListRow>
              </li>
            ))}
            {others.map(({ exercise, lines }) => (
              <li key={exercise.id}>
                <ListRow title={exercise.name} subtitle={lines.join(' · ')} />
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

      <PushEntry
        appSlug="fitness"
        description="Get a buzz on this phone when a rest between sets ends, even with the screen off."
        onSendTest={sendRestTestAction}
      />

      <FeedbackEntry appSlug="fitness" screens={FEEDBACK_SCREENS} />

      <BodyWeightSheet
        open={isWeighing}
        today={today}
        lastKg={weight?.weightKg ?? null}
        onClose={() => setIsWeighing(false)}
      />
      <RepMaxSheet target={maxTarget} onClose={() => setMaxTarget(null)} />
      <InjurySheet target={injuryTarget} onClose={() => setInjuryTarget(null)} />
    </GlassPanel>
  )
}
