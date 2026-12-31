'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Card } from '@/lib/ui/card'
import { StatTile } from '@/lib/ui/stat-tile'
import {
  addDaysToKey,
  formatDayTitle,
  formatWeekday,
  type DateKey,
} from '../../domain/macros-day.entity'
import { summarizeWeek } from '../../domain/macros-summary.entity'
import { MacrosDayNav } from '../components/macros-day-nav.component'
import { DAYS_LOADED } from '../components/macros-store.component'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { dayHref } from '../components/macros-day-href'

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')

/** Bars leave headroom above the target line, so a day over target still fits. */
const HEADROOM = 1.25

/**
 * Seven days of calories against the target, with averages over the days logged and not left out. Tapping a day
 * opens it on Today, to see and add what was eaten that day.
 */
export const MacrosWeekScreen = () => {
  const today = useMacrosToday()
  const { data } = useMacrosStore()
  const [picked, setPicked] = useState<DateKey | null>(null)
  const lastKey = picked ?? today
  const oldest = addDaysToKey(today, -(DAYS_LOADED - 1))
  const week = summarizeWeek(data.entries, lastKey, data.targets, data.marks)
  const target = data.targets.calories
  const top = Math.max(target * HEADROOM, ...week.days.map((day) => day.totals.calories))
  const firstKey = week.days[0]?.dateKey ?? lastKey
  const go = (days: number) => {
    const next = addDaysToKey(lastKey, days)
    setPicked(next >= today ? null : next)
  }

  return (
    <main className="flex flex-1 flex-col gap-5">
      <h1 className="type-title">Week</h1>
      <MacrosDayNav
        title={`${formatDayTitle(firstKey, today)} to ${formatDayTitle(lastKey, today)}`}
        previousLabel="Previous week"
        nextLabel="Next week"
        onPrevious={() => go(-7)}
        onNext={() => go(7)}
        canGoBack={addDaysToKey(firstKey, -1) >= oldest}
        canGoForward={lastKey < today}
      />

      <Card as="section" aria-label="Calories each day" className="p-4">
        <div className="relative flex h-44 items-end gap-2">
          <div
            aria-hidden
            className="absolute inset-x-0 border-t-2 border-dashed border-(--macros-link)/50"
            style={{ bottom: `${(target / top) * 100}%` }}
          />
          {week.days.map((day) => {
            const isOver = day.totals.calories > target * 1.1
            return (
              <div key={day.dateKey} className="flex h-full flex-1 flex-col justify-end">
                <div
                  className="rounded-t-md"
                  style={{
                    height: `${(day.totals.calories / top) * 100}%`,
                    background: isOver ? 'var(--macros-over)' : 'var(--primary)',
                    opacity: day.isLeftOut ? 0.35 : 1,
                  }}
                />
              </div>
            )
          })}
        </div>
        <ol className="mt-2 flex gap-2">
          {week.days.map((day) => (
            <li key={day.dateKey} className="flex flex-1">
              <Link
                href={dayHref(day.dateKey, today)}
                aria-label={`${formatWeekday(day.dateKey)}: ${day.logged ? `${kcal(day.totals.calories)} kcal` : 'nothing logged'}${day.isLeftOut ? ', left out' : ''}. Open the day`}
                className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-md text-xs outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-medium">{formatWeekday(day.dateKey)}</span>
                <span className="text-muted-foreground tabular-nums">
                  {day.logged ? kcal(day.totals.calories) : '–'}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-3 type-caption">
          Dashed line: your target of {kcal(target)} kcal. Tap a day to open it.
          {week.days.some((day) => day.isLeftOut) && ' Pale days were left out of the averages.'}
        </p>
      </Card>

      {week.daysCounted === 0 ? (
        <p className="type-caption">
          {week.daysLogged === 0 ? 'Nothing logged this week.' : 'No day counts this week.'}
        </p>
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          {(
            [
              ['Average a day', `${kcal(week.average.calories)} kcal`],
              [
                'Protein a day',
                `${kcal(week.average.proteinG)} of ${kcal(data.targets.proteinG)} g`,
              ],
              ['Days logged', `${week.daysLogged} of 7`],
              ['Near target', `${week.daysNearTarget} of ${week.daysCounted} days`],
            ] as const
          ).map(([label, value]) => (
            <StatTile key={label} label={label} value={value} valueClassName="tabular-nums" />
          ))}
        </dl>
      )}
    </main>
  )
}
