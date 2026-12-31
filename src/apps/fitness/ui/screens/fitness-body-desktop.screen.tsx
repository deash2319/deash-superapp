'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { DesktopPage } from '@/lib/ui/desktop-page'
import {
  bodyFindings,
  injuryTimeline,
  TIMELINE_WEEKS,
} from '../../domain/fitness-body-findings.entity'
import { dayWithWeekday, shortDay, toDayKey } from '../../domain/fitness-day.entity'
import { muscleWork } from '../../domain/fitness-muscle-work.entity'
import { BodyFigures } from '../components/fitness-body-figures.component'
import { BodyFindings } from '../components/fitness-body-findings.component'
import { InjuryTimeline } from '../components/fitness-injury-timeline.component'
import { NotMedicalAdvice } from '../components/fitness-not-medical.component'
import { useFitnessBodyCheck } from '../hooks/use-fitness-body-check.hook'
import { useBodyFeels } from '../hooks/use-fitness-body-feels.hook'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

/** Every second Monday of the weeks the timeline shows, oldest first. */
const timelineMondays = (now: Date) => {
  const sinceMonday = (now.getDay() + 6) % 7
  return Array.from({ length: TIMELINE_WEEKS / 2 }, (_, index) =>
    toDayKey(
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - sinceMonday - 7 * (TIMELINE_WEEKS - 1 - index * 2),
      ),
    ),
  )
}

/**
 * How the body feels beside what it was trained with, one check-in at a time, for a laptop: Health
 * shows it as Body (ADR-0028). Today opens blank and nothing is kept until it is saved.
 */
export const FitnessBodyDesktopScreen = ({ planHref }: { planHref: string }) => {
  const { data } = useFitnessStore()
  const now = useNow()
  const check = useFitnessBodyCheck()
  const feels = useBodyFeels(check)
  const today = toDayKey(now)

  const training = { workouts: data.workouts, sets: data.liftSets, exercises: data.exercises }
  const work = muscleWork(training, check.day)
  const findings = bodyFindings({
    ...training,
    marks: check.marks,
    injuries: data.injuries,
    work,
    day: check.day,
  })
  const mondays = timelineMondays(now)
  const spans = injuryTimeline(
    { ...training, injuries: data.injuries, cardio: data.cardioEntries },
    mondays[0] ?? today,
    today,
  )
  const status = check.isNew
    ? check.isChanged
      ? 'New entry, not saved yet'
      : 'New entry'
    : check.isChanged
      ? 'Changes not saved yet'
      : 'Saved entry'
  const saveLabel = !check.isNew
    ? 'Save changes'
    : check.marks.length > 0
      ? 'Save entry'
      : 'Save as all normal'

  return (
    <DesktopPage
      title="Body"
      titleClassName="text-xl font-medium"
      className="h-dvh min-h-[42rem] flex-none gap-3.5 pt-6 pb-6"
      extra={
        <div className="-ml-4 flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous entry"
            disabled={!check.goBack}
            onClick={() => check.goBack?.()}
          >
            <ChevronLeftIcon />
          </Button>
          <p className="min-w-28 text-center font-semibold" aria-live="polite">
            {check.isToday ? `Today, ${shortDay(check.day)}` : dayWithWeekday(check.day)}
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next entry"
            disabled={!check.goForward}
            onClick={() => check.goForward?.()}
          >
            <ChevronRightIcon />
          </Button>
          <p role="status" className="ml-1.5 text-muted-foreground">
            {status}
          </p>
        </div>
      }
      action={
        <div className="flex items-center gap-2">
          {check.copy && (
            <Button variant="secondary" className="h-9.5 text-sm" onClick={check.copy.run}>
              Copy {shortDay(check.copy.from)}
            </Button>
          )}
          {check.undo && (
            <Button variant="secondary" className="h-9.5 text-sm" onClick={check.undo}>
              {check.isNew ? 'Start over' : 'Undo changes'}
            </Button>
          )}
          {(check.isNew || check.isChanged) && (
            <Button
              className="h-9.5 text-sm"
              disabled={check.isSaving}
              onClick={() => void check.save()}
            >
              {saveLabel}
            </Button>
          )}
          <AppThemePill />
        </div>
      }
    >
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16rem] gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem]">
        <BodyFigures check={check} feels={feels} work={work} />
        <Card
          isDense
          as="section"
          aria-label="What stands out"
          className="flex min-h-0 flex-col gap-2.5 overflow-y-auto px-4.5 py-4"
        >
          <h2 className="font-semibold">What stands out</h2>
          <BodyFindings findings={findings} check={check} planHref={planHref} />
          <p className="mt-auto pt-3 text-[13px] text-muted-foreground">
            Sharp pain, swelling or numbness needs a doctor.
          </p>
          <NotMedicalAdvice />
        </Card>
      </div>
      <Card as="section" aria-label="Injuries" className="flex flex-col gap-2.5 px-4.5 pt-3.5 pb-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">Injuries</h2>
          {spans.length > 0 && (
            <p className="text-[13px] text-muted-foreground">A dot is a workout that loaded it</p>
          )}
        </div>
        {spans.length > 0 ? (
          <div className="max-h-36 overflow-y-auto">
            <InjuryTimeline spans={spans} mondays={mondays} today={today} />
          </div>
        ) : (
          <p className="text-muted-foreground">None in the last 12 weeks.</p>
        )}
      </Card>
    </DesktopPage>
  )
}
