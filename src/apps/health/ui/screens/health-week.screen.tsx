'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Card } from '@/lib/ui/card'
import { DesktopPage } from '@/lib/ui/desktop-page'
import {
  addDays,
  dayWithWeekday,
  mondayOf,
  shortDay,
  weekdayName,
  weekOf,
  type DayKey,
} from '../../domain/health-day.entity'
import {
  dayToAskAbout,
  finishedDays,
  leftToday,
  loggedOn,
  projectWeek,
  runningTotal,
  statusOf,
  usualWeek,
  type DayPlan,
  type Ledger,
} from '../../domain/health-log.entity'
import { against, amount, weekRecap } from '../../domain/health-words.entity'
import { HealthBigNumber } from '../components/health-big-number.component'
import { HealthLineSwitch } from '../components/health-line-switch.component'
import { HealthRidge, type RidgeLine } from '../components/health-ridge.component'
import { HealthUsualWeek } from '../components/health-usual-week.component'
import { HealthWhatIf } from '../components/health-what-if.component'
import { useHealthStore } from '../hooks/use-health-store.hook'

const finishedTotals = (ledger: Ledger, week: readonly DayKey[]) =>
  runningTotal(ledger, week).filter(({ day }) => finishedDays(ledger, [day]).length > 0)

/** Asks about a finished day with little or no food, since the total leaves it out. */
const DayQuestion = ({ day }: { day: DayKey }) => {
  const { own, answer, addFood } = useHealthStore()
  const isEmpty = statusOf(own, day) === 'empty'
  return (
    <Card role="status" className="flex flex-wrap items-center gap-2.5 py-2.5 pr-3 pl-4.5">
      <p className="mr-auto">
        <strong className="font-semibold">
          {isEmpty
            ? `Nothing is logged for ${dayWithWeekday(day)}.`
            : `${dayWithWeekday(day)} has only ${amount(loggedOn(own, day).kcal)} kcal.`}
        </strong>{' '}
        {isEmpty ? 'It isn’t counted.' : 'It isn’t counted yet. Was that everything?'}
      </p>
      <Button className="h-9 px-3.5 text-sm" onClick={() => addFood(day)}>
        Add food
      </Button>
      {!isEmpty && (
        <Button
          variant="secondary"
          className="h-9 px-3.5 text-sm"
          onClick={() => answer(day, 'all')}
        >
          Yes, count it
        </Button>
      )}
      <Button variant="secondary" className="h-9 px-3.5 text-sm" onClick={() => answer(day, 'out')}>
        Leave it out
      </Button>
    </Card>
  )
}

/** This week against target: how far under or over in total, and where it is heading. */
export const HealthWeekScreen = () => {
  const { own, other, today, start, addFood } = useHealthStore()
  const [monday, setMonday] = useState(mondayOf(today))
  const [shown, setShown] = useState({ before: true, lifetime: false, other: false })
  const [plans, setPlans] = useState<Record<DayKey, DayPlan | undefined>>({})

  const isNow = monday === mondayOf(today)
  const week = weekOf(monday)
  const weekBefore = weekOf(addDays(monday, -7))
  const firstMonday = own.first ? mondayOf(own.first) : mondayOf(today)
  const hasBefore = monday > firstMonday
  const finished = finishedTotals(own, week)
  const counted = finished.filter(({ net }) => net !== null).length
  const total = finished.at(-1)?.total ?? 0
  const lifetime = usualWeek(own)
  const lifetimeTotals = lifetime?.map((_, index) =>
    lifetime.slice(0, index + 1).reduce((sum, net) => sum + net, 0),
  )
  const before = hasBefore ? runningTotal(own, weekBefore) : []

  const days = isNow ? projectWeek(own, plans, start.workoutKcal) : []
  const projected = days.map((_, index) =>
    days.slice(0, index + 1).reduce((sum, { net }) => sum + net, total),
  )
  const isTried = days.some(({ day }) => plans[day])
  const otherTotals = other ? finishedTotals(other.ledger, week).map((day) => day.total) : []

  const lines: RidgeLine[] = [
    ...(shown.before && hasBefore
      ? [
          {
            id: 'before' as const,
            label: isNow ? 'Last week' : 'Week before',
            totals: before.map((day) => day.total),
          },
        ]
      : []),
    ...(shown.lifetime && lifetimeTotals
      ? [{ id: 'lifetime' as const, label: 'Lifetime', totals: lifetimeTotals }]
      : []),
    ...(shown.other && other
      ? [{ id: 'other' as const, label: other.name, totals: otherTotals }]
      : []),
  ]
  const ask = isNow ? dayToAskAbout(own, week) : null
  const lastDay = finished.at(-1)?.day
  const lastTotal = before.at(-1)?.total ?? 0
  const go = (weeks: number) => setMonday(addDays(monday, weeks * 7))

  return (
    <DesktopPage
      title={`${shortDay(monday)} – ${shortDay(addDays(monday, 6))}`}
      titleClassName="text-xl font-medium"
      className="min-h-dvh gap-3.5 pt-6 pb-6"
      extra={
        <div className="-ml-4 flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous week"
            disabled={!hasBefore}
            onClick={() => go(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next week"
            disabled={isNow}
            onClick={() => go(1)}
          >
            <ChevronRightIcon />
          </Button>
          {!isNow && (
            <Button
              variant="secondary"
              className="h-9 px-3.5 text-sm"
              onClick={() => setMonday(mondayOf(today))}
            >
              This week
            </Button>
          )}
        </div>
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          <HealthLineSwitch
            label={isNow ? 'Last week' : 'Week before'}
            color="var(--health-before)"
            isOn={shown.before}
            onChange={(isOn) => setShown({ ...shown, before: isOn })}
          />
          <HealthLineSwitch
            label="Lifetime"
            color="var(--foreground)"
            isDotted
            isOn={shown.lifetime}
            onChange={(isOn) => setShown({ ...shown, lifetime: isOn })}
          />
          {other && (
            <HealthLineSwitch
              label={other.name}
              color="var(--health-other)"
              isOn={shown.other}
              onChange={(isOn) => setShown({ ...shown, other: isOn })}
            />
          )}
          <AppThemePill />
        </div>
      }
    >
      {ask && <DayQuestion day={ask} />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {finished.length > 0 || !isNow ? (
          <HealthBigNumber
            kcal={total}
            when={isNow ? 'so far' : 'that week'}
            detail={`${counted} ${counted === 1 ? 'day' : 'days'} counted${isNow ? ', today joins tonight' : ''}`}
          />
        ) : (
          <HealthBigNumber
            kcal={hasBefore ? lastTotal : 0}
            when={hasBefore ? 'last week' : 'so far'}
            detail="This week counts from tonight"
          />
        )}
        {isNow && (
          <dl className="grid grid-cols-[auto_auto] gap-x-2 text-right leading-snug [&_dd]:font-semibold [&_dt]:text-muted-foreground">
            {lastDay ? (
              <>
                <dt>By {weekdayName(lastDay)} last week</dt>
                <dd>
                  {before.length > 0
                    ? against(before[finished.length - 1]?.total ?? 0)
                    : 'no entries'}
                </dd>
                <dt>By {weekdayName(lastDay)} usually</dt>
                <dd>
                  {lifetimeTotals
                    ? against(lifetimeTotals[finished.length - 1] ?? 0)
                    : 'after 4 full weeks'}
                </dd>
              </>
            ) : (
              <>
                <dt>Today</dt>
                <dd>{against(-leftToday(own)).replace('under', 'left')}</dd>
              </>
            )}
          </dl>
        )}
      </div>
      {shown.lifetime && !lifetime && (
        <p role="status" className="text-sm text-muted-foreground">
          Lifetime appears after 4 full weeks.
        </p>
      )}
      {shown.other && other && otherTotals.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {other.name} has no finished days logged this week.
        </p>
      )}
      <HealthRidge
        ledger={own}
        week={week}
        finished={finished}
        projected={projected}
        projectedLabel={isNow ? (isTried ? 'What if' : 'You’d end at') : 'That week'}
        lines={lines}
        onPickDay={addFood}
      />
      {isNow && (
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)] gap-3.5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
          <HealthWhatIf
            ledger={own}
            days={days}
            plans={plans}
            end={projected.at(-1) ?? total}
            upNext={start.upNext}
            workoutKcal={start.workoutKcal}
            onPlan={(day, plan) => setPlans({ ...plans, [day]: plan })}
            onReset={() => setPlans({})}
          />
          <HealthUsualWeek ledger={own} />
          <Card
            as="section"
            aria-label="Recap"
            className="flex flex-col gap-2 px-4.5 py-3.5 max-xl:col-span-2"
          >
            <h2 className="font-semibold">Recap</h2>
            <p>{weekRecap(own)}</p>
            <p className="text-[13px] text-muted-foreground">
              Worked out from your logs. Food counted by AI is an estimate.
            </p>
          </Card>
        </div>
      )}
    </DesktopPage>
  )
}
