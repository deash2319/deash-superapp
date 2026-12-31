'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Card } from '@/lib/ui/card'
import { DesktopPage } from '@/lib/ui/desktop-page'
import { shortDay } from '../../domain/health-day.entity'
import {
  finishedDays,
  loggedOn,
  netOf,
  paceOf,
  runningTotal,
  statusOf,
  type Ledger,
} from '../../domain/health-log.entity'
import { rangeDays, type HealthRange } from '../../domain/health-range.entity'
import { againstADay, rangeRecap } from '../../domain/health-words.entity'
import { HealthBigNumber } from '../components/health-big-number.component'
import { HealthBlanket } from '../components/health-blanket.component'
import { HealthLineSwitch } from '../components/health-line-switch.component'
import { HealthLongRidge } from '../components/health-long-ridge.component'
import { HealthRangePicker } from '../components/health-range-picker.component'
import { HealthSegments } from '../components/health-segments.component'
import { HealthUsualWeek } from '../components/health-usual-week.component'
import { HealthWeight } from '../components/health-weight.component'
import { useHealthStore } from '../hooks/use-health-store.hook'

type Chart = 'blanket' | 'ridge'
const CHARTS = [
  ['blanket', 'Blanket'],
  ['ridge', 'Ridge'],
] as const satisfies readonly (readonly [Chart, string])[]

const Count = ({ value, of, label }: { value: number; of?: number; label: string }) => (
  <div className="text-[13px] text-muted-foreground">
    <b className="block text-3xl leading-tight font-light tracking-tight text-foreground">
      {value}
      {of !== undefined && <small className="text-base text-muted-foreground"> of {of}</small>}
    </b>
    {label}
  </div>
)

/** A longer look back: every day as a patch or one long running total, and what goes with it. */
export const HealthTrendsScreen = () => {
  const { own, other, today, start, addFood } = useHealthStore()
  const router = useRouter()
  const [chart, setChart] = useState<Chart>('blanket')
  const [range, setRange] = useState<HealthRange>({ weeks: 4 })
  const [showsOther, setShowsOther] = useState(false)

  const days = rangeDays(range, today)
  const finishedOf = (ledger: Ledger) => runningTotal(ledger, finishedDays(ledger, days))
  const mine = finishedOf(own)
  const counted = mine.filter(({ net }) => net !== null).map(({ day }) => day)
  const since = own.first && own.first > (days[0] ?? '') ? own.first : (days[0] ?? today)
  const theirs = other && showsOther ? { name: other.name, days: finishedOf(other.ledger) } : null
  const proteinDays = counted.filter(
    (day) => loggedOn(own, day).proteinG >= own.target.proteinG,
  ).length
  const workouts = days.reduce((sum, day) => sum + loggedOn(own, day).workouts.length, 0)

  return (
    <DesktopPage
      title="Trends"
      titleClassName="text-xl font-medium"
      className="min-h-dvh gap-3.5 pt-6 pb-6"
      extra={
        <div className="-ml-3">
          <HealthSegments label="Chart" value={chart} options={CHARTS} onChange={setChart} />
        </div>
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          <HealthRangePicker range={range} days={days} today={today} onChange={setRange} />
          {other && (
            <HealthLineSwitch
              label={other.name}
              color="var(--health-other)"
              isOn={showsOther}
              onChange={setShowsOther}
            />
          )}
          <AppThemePill />
        </div>
      }
    >
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_16.5rem] gap-3.5 xl:grid-cols-[minmax(0,1fr)_18.75rem]">
        <Card as="section" aria-label="Total" className="flex flex-col gap-3 px-5.5 pt-4 pb-3.5">
          <HealthBigNumber
            isSmall
            kcal={mine.at(-1)?.total ?? 0}
            when={`since ${shortDay(since)}`}
            detail={`${counted.length > 0 ? `${againstADay(paceOf(own, days).average)}, ` : ''}${counted.length} finished ${counted.length === 1 ? 'day' : 'days'} counted`}
          >
            {chart === 'blanket' && (
              <p className="ml-auto flex items-center gap-2 text-[13px] text-muted-foreground">
                Under
                <i className="h-3 w-28 rounded-full bg-linear-to-r from-(--health-under) via-(--health-wool) to-(--health-over)" />
                Over
              </p>
            )}
          </HealthBigNumber>
          {theirs && theirs.days.length === 0 && (
            <p role="status" className="text-sm text-muted-foreground">
              {theirs.name} has no finished days logged in these dates.
            </p>
          )}
          {chart === 'blanket' ? (
            <HealthBlanket
              people={[
                { name: 'You', ledger: own, canAdd: true },
                ...(theirs && other
                  ? [{ name: other.name, ledger: other.ledger, canAdd: false }]
                  : []),
              ]}
              days={days}
              onPickDay={(day) =>
                netOf(own, day) === null && !['left-out', 'skipped'].includes(statusOf(own, day))
                  ? addFood(day)
                  : router.push(`/health/history?day=${day}`)
              }
            />
          ) : (
            <HealthLongRidge days={days} mine={mine} other={theirs} />
          )}
        </Card>
        <aside className="flex min-h-0 flex-col gap-3">
          <HealthUsualWeek ledger={own} height={150} />
          <HealthWeight weights={start.weights} days={days} />
          <Card
            as="section"
            aria-label="Protein and workouts"
            className="flex flex-col gap-1 px-4 py-3"
          >
            <h2 className="font-semibold">Protein and workouts</h2>
            <div className="flex gap-6">
              <Count value={proteinDays} of={counted.length} label="days protein reached" />
              <Count value={workouts} label={workouts === 1 ? 'workout' : 'workouts'} />
            </div>
          </Card>
          <Card as="section" aria-label="Recap" className="flex flex-1 flex-col gap-1.5 px-4 py-3">
            <h2 className="font-semibold">Recap</h2>
            <p>{rangeRecap(own, days)}</p>
            <p className="text-[13px] text-muted-foreground">
              Worked out from your logs. Food counted by AI is an estimate.
            </p>
          </Card>
        </aside>
      </div>
    </DesktopPage>
  )
}
