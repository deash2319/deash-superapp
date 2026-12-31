'use client'

import { useState, type ReactNode } from 'react'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { DesktopPage } from '@/lib/ui/desktop-page'
import { toast } from '@/lib/ui/toast'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { usableFeelings } from '../../domain/fitness-body-entry.entity'
import { dayWithWeekday, shortDay, toDayKey } from '../../domain/fitness-day.entity'
import { injuryName, isActiveInjury } from '../../domain/fitness-injury.entity'
import { weeklySets, weigh } from '../../domain/fitness-loom.entity'
import { CoachPrivacy } from '../components/fitness-coach-privacy.component'
import { CoachSends } from '../components/fitness-coach-sends.component'
import { Loom } from '../components/fitness-loom.component'
import { NotMedicalAdvice } from '../components/fitness-not-medical.component'
import { PlanRequest } from '../components/fitness-plan-request.component'
import { WeeklySets } from '../components/fitness-weekly-sets.component'
import { BODY_PART_LABELS } from '@/lib/body/body-marks'
import { useFitnessLoom } from '../hooks/use-fitness-loom.hook'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

const Side = ({
  title,
  extra,
  children,
}: {
  title: string
  extra?: ReactNode
  children: ReactNode
}) => (
  <Card as="section" aria-label={title} className="flex flex-col gap-1.5 px-4 py-3">
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      {extra}
    </div>
    {children}
  </Card>
)

/**
 * Next week's training, for a laptop: Health shows it as Plan (ADR-0028). It opens on the current
 * routine, or on what the coach drafts, to change by dragging. Nothing is saved until it is started.
 */
export const FitnessPlanDesktopScreen = () => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const loom = useFitnessLoom()
  const saving = useOneAtATime()
  const [sendFeelings, setSendFeelings] = useState(true)
  const [showsRest, setShowsRest] = useState(false)

  const planned = loom.days.flatMap((day) => day.exercises)
  const sets = planned.reduce((sum, one) => sum + one.sets, 0)
  const heavier = planned.filter((one) => {
    const exercise = loom.exerciseOf(one.exerciseId)
    return exercise && weigh(one, exercise, loom.context).placement.kind === 'up'
  }).length
  const injuries = data.injuries.filter(isActiveInjury)
  const felt = usableFeelings(data.bodyEntries, toDayKey(now))
  const tooSore = (felt?.entry.marks ?? []).filter((mark) => mark.feeling === 'too_sore')
  const isUnchanged = !loom.isFromCoach && !loom.isChanged
  const isEmptyDay = loom.days.some((day) => day.exercises.length === 0)

  const start = () =>
    saving.once(async () => {
      const plan = loom.toSave()
      if (!plan) return
      // What was active before, waiting or not, is what Undo brings back.
      const before = data.upcomingRoutine ?? data.routine
      const isSaved = await run((app) => app.saveRoutine(plan.routine, plan.newLifts))
      if (!isSaved) return
      loom.reset()
      const message = `${plan.routine.name} starts on ${dayWithWeekday(plan.routine.startedOn)}`
      if (before) {
        toastWithUndo(
          message,
          () => void run((app) => app.saveRoutine(before), 'Kept your old plan'),
        )
      } else toast(message)
    })

  return (
    <DesktopPage
      title="Plan"
      titleClassName="text-xl font-medium"
      className="h-dvh min-h-[42rem] flex-none gap-3.5 pt-6 pb-6"
      extra={
        <p className="-ml-4 text-muted-foreground">
          {loom.isFromCoach
            ? 'the coach’s draft'
            : data.routine
              ? `from ${data.routine.name}, your plan now`
              : 'with the AI coach'}
        </p>
      }
      action={
        <div className="flex items-center gap-2">
          {loom.undo && (
            <Button variant="secondary" className="h-9.5 text-sm" onClick={loom.undo}>
              Undo
            </Button>
          )}
          {loom.isFromCoach && data.routine && (
            <Button variant="secondary" className="h-9.5 text-sm" onClick={loom.reset}>
              Back to my plan
            </Button>
          )}
          <Button
            className="h-9.5 text-sm"
            disabled={saving.isBusy || isUnchanged || isEmptyDay || planned.length === 0}
            onClick={() => void start()}
          >
            Start this on Monday
          </Button>
          <AppThemePill />
        </div>
      }
    >
      <PlanRequest sendFeelings={sendFeelings} onDrafted={loom.load} />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_16rem] gap-3.5 xl:grid-cols-[minmax(0,1fr)_18.25rem]">
        <Card
          isDense
          as="section"
          aria-label="The week"
          className="flex min-h-0 flex-col gap-2 px-5 pt-3.5 pb-3"
        >
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable]">
            {loom.days.length === 0 && (
              <p className="pb-3 text-muted-foreground">
                No plan yet. Say what you want above and ask the coach: the week it drafts shows
                here, to change before you start it.
              </p>
            )}
            <Loom loom={loom} showsRest={showsRest} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            <button
              type="button"
              aria-expanded={showsRest}
              onClick={() => setShowsRest(!showsRest)}
              className="rounded underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {showsRest ? 'Fold the rest of the list' : 'Show the rest of the list'}
            </button>
            {(
              [
                ['Same as last time', 2.6, undefined],
                ['Heavier', 7, undefined],
                ['Lighter', 3, '6 5'],
                ['New to you', 2.8, '1 6'],
              ] as const
            ).map(([label, strokeWidth, strokeDasharray]) => (
              <span key={label} className="flex items-center gap-1.5">
                <svg aria-hidden width={24} height={10}>
                  <line
                    x1={4}
                    x2={20}
                    y1={5}
                    y2={5}
                    stroke="var(--foreground)"
                    strokeLinecap="round"
                    {...{ strokeWidth, strokeDasharray }}
                  />
                </svg>
                {label}
              </span>
            ))}
            <span className="ml-auto max-xl:hidden">Drag a ring to another lift to swap it</span>
          </div>
        </Card>
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          {loom.days.length > 0 && (
            <Side title="This plan">
              <p>
                {loom.days.length} {loom.days.length === 1 ? 'day' : 'days'}, {planned.length}{' '}
                exercises, {sets} sets.{' '}
                {heavier > 0 && (
                  <strong className="font-semibold">
                    {heavier} {heavier === 1 ? 'goes' : 'go'} up in weight.
                  </strong>
                )}
              </p>
              {isEmptyDay && (
                <p role="alert" className="text-sm text-destructive">
                  A day has nothing in it. Add a lift from the bank, or undo.
                </p>
              )}
              {data.upcomingRoutine && isUnchanged && (
                <p className="text-sm text-muted-foreground">
                  {data.upcomingRoutine.name} is set to start on{' '}
                  {shortDay(data.upcomingRoutine.startedOn)}.
                </p>
              )}
            </Side>
          )}
          <Side
            title="Sets a week"
            extra={<p className="text-[13px] text-muted-foreground">○ now ● plan</p>}
          >
            <WeeklySets
              now={data.routine ? weeklySets(data.routine, loom.context.exercises) : new Map()}
              plan={
                loom.routine
                  ? weeklySets({ ...loom.routine, days: loom.days }, loom.context.exercises)
                  : new Map()
              }
            />
          </Side>
          {loom.isFromCoach && loom.routine && (
            <Side title="Why this one">
              <p>{loom.routine.summary}</p>
              <p className="text-[13px] text-muted-foreground">
                Written by the AI coach{loom.isChanged ? ', before your changes' : ''}.
              </p>
              {loom.removed.length > 0 && (
                <ul aria-label="Left out" className="text-[13px] text-muted-foreground">
                  {loom.removed.map((one) => (
                    <li key={one.exerciseKey}>
                      Left out {one.name}: {one.reason}
                    </li>
                  ))}
                </ul>
              )}
            </Side>
          )}
          <Side title="Working around">
            {injuries.length === 0 && tooSore.length === 0 && <p>Nothing marked.</p>}
            {injuries.length > 0 && (
              <p>
                {injuries.map((injury) => `${injuryName(injury)}, ${injury.level}`).join('. ')}.
              </p>
            )}
            {tooSore.map(({ part }) => (
              <p key={part}>
                <strong className="font-semibold">{BODY_PART_LABELS[part]} feels too sore.</strong>{' '}
                Its weights stay the same.
              </p>
            ))}
            <NotMedicalAdvice />
          </Side>
          <Side title="What the coach gets">
            <CoachPrivacy />
            <CoachSends sendFeelings={sendFeelings} onSendFeelings={setSendFeelings} />
          </Side>
        </aside>
      </div>
    </DesktopPage>
  )
}
