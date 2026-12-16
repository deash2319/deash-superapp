'use client'

import { useState } from 'react'
import {
  addDaysToKey,
  formatDayTitle,
  formatWeekday,
  fromDateKey,
  type DateKey,
} from '../../domain/macros-day.entity'
import { summarizeWeek } from '../../domain/macros-summary.entity'
import { MacrosDayNav } from '../components/macros-day-nav.component'
import { MacrosLogSheet } from '../components/macros-log-sheet.component'
import { DAYS_LOADED } from '../components/macros-store.component'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')

/** Bars leave headroom above the target line, so a day over target still fits. */
const HEADROOM = 1.25

const DAY_NAME = new Intl.DateTimeFormat('en-SG', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
})

/**
 * Seven days of calories against the target, with averages over the days logged. Tapping a day
 * logs food on it, for a meal that was not logged at the time.
 */
export const MacrosWeekScreen = () => {
  const today = useMacrosToday()
  const { data } = useMacrosStore()
  const [picked, setPicked] = useState<DateKey | null>(null)
  const [addingTo, setAddingTo] = useState<DateKey | null>(null)
  const lastKey = picked ?? today
  const oldest = addDaysToKey(today, -(DAYS_LOADED - 1))
  const week = summarizeWeek(data.entries, lastKey, data.targets)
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

      <section
        aria-label="Calories each day"
        className="rounded-lg bg-card p-4 text-card-foreground"
      >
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
                  }}
                />
              </div>
            )
          })}
        </div>
        <ol className="mt-2 flex gap-2">
          {week.days.map((day) => (
            <li key={day.dateKey} className="flex flex-1">
              <button
                type="button"
                onClick={() => setAddingTo(day.dateKey)}
                aria-label={`${formatWeekday(day.dateKey)}: ${day.logged ? `${kcal(day.totals.calories)} kcal` : 'nothing logged'}. Add food`}
                className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-md text-xs outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-medium">{formatWeekday(day.dateKey)}</span>
                <span className="text-muted-foreground tabular-nums">
                  {day.logged ? kcal(day.totals.calories) : '+'}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-3 type-caption">
          Dashed line: your target of {kcal(target)} kcal. Tap a day to add food to it.
        </p>
      </section>

      {week.daysLogged === 0 ? (
        <p className="type-caption">Nothing logged this week.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          {[
            ['Average a day', `${kcal(week.average.calories)} kcal`],
            ['Protein a day', `${kcal(week.average.proteinG)} of ${kcal(data.targets.proteinG)} g`],
            ['Days logged', `${week.daysLogged} of 7`],
            ['Near target', `${week.daysNearTarget} of ${week.daysLogged} days`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg bg-card p-3 text-card-foreground">
              <dt className="type-caption">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <MacrosLogSheet
        open={addingTo !== null}
        onOpenChange={(open) => !open && setAddingTo(null)}
        dateKey={addingTo ?? today}
        title={
          addingTo && addingTo !== today
            ? `Log food · ${DAY_NAME.format(fromDateKey(addingTo))}`
            : undefined
        }
      />
    </main>
  )
}
