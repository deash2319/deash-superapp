'use client'

import { CalendarCheckIcon, CameraIcon, SparklesIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { ListRow } from '@/lib/ui/list-row'
import { EmptyState } from '@/lib/ui/states'
import { EATEN_PERCENT, MEAL_LABELS, MEALS } from '../../domain/macros.constants'
import { burnedOn } from '../../domain/macros-burn.entity'
import { addDaysToKey, formatDayTitle, type DateKey } from '../../domain/macros-day.entity'
import { isMainMeal } from '../../domain/macros-day-mark.entity'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import { summarizeDay } from '../../domain/macros-summary.entity'
import { MacrosCalorieBar } from '../components/macros-calorie-bar.component'
import { dayFromAddress, dayHref } from '../components/macros-day-href'
import { MacrosLeaveDayOut, MacrosMealGap } from '../components/macros-day-marks.component'
import { MacrosDayNav } from '../components/macros-day-nav.component'
import { MacrosEntrySheet } from '../components/macros-entry-sheet.component'
import { MacrosBatchSheet } from '../components/macros-batch-sheet.component'
import { MacrosLogSheet } from '../components/macros-log-sheet.component'
import { MacrosMacroBars } from '../components/macros-macro-bars.component'
import { DAYS_LOADED } from '../components/macros-store.component'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')

const describeEntry = (entry: FoodEntry) => {
  if (entry.note) return entry.note
  if (entry.estimateSource !== 'ai') return undefined
  return entry.eatenPercent !== null && entry.eatenPercent < EATEN_PERCENT.max
    ? `AI estimate · ate about ${entry.eatenPercent}%`
    : 'AI estimate'
}

type TodayProps = {
  /** The day asked for in the address (`?day=`), as opened from Week. */
  day?: string
}

/**
 * The day's calories and macros against the targets, and what was eaten, meal by meal. Opens on
 * the day in the address (from Week), and keeps the address in step as the arrows move, so
 * refreshing or going back returns to the same day.
 */
export const MacrosTodayScreen = ({ day }: TodayProps) => {
  const today = useMacrosToday()
  const { data } = useMacrosStore()
  const oldest = addDaysToKey(today, -(DAYS_LOADED - 1))
  // Null follows today, so the screen moves on at midnight.
  const [picked, setPicked] = useState<DateKey | null>(() => dayFromAddress(day, { today, oldest }))
  const [isLogging, setIsLogging] = useState(false)
  const [isBatching, setIsBatching] = useState(false)
  const [photos, setPhotos] = useState<File[]>([])
  const [editing, setEditing] = useState<FoodEntry | null>(null)

  const dateKey = picked ?? today
  const summary = summarizeDay(data.entries, dateKey, data.targets)
  const title = formatDayTitle(dateKey, today)
  const burned = burnedOn(data.burns, dateKey)
  // Exercise earns its calories back: what is left counts what was burnt at the gym.
  const left = summary.caloriesLeft + burned
  const show = (next: DateKey) => {
    setPicked(next === today ? null : next)
    // Next.js keeps its router in step with the browser's own history calls.
    window.history.replaceState(null, '', dayHref(next, today))
  }
  const go = (days: number) => show(addDaysToKey(dateKey, days))

  return (
    <main className="flex flex-1 flex-col gap-5">
      <MacrosDayNav
        title={title}
        previousLabel="Previous day"
        nextLabel="Next day"
        onPrevious={() => go(-1)}
        onNext={() => go(1)}
        canGoBack={dateKey > oldest}
        canGoForward={dateKey < today}
      />
      {dateKey !== today && (
        <Button variant="secondary" className="self-center" onClick={() => show(today)}>
          <CalendarCheckIcon aria-hidden />
          Back to today
        </Button>
      )}

      <header className="flex flex-col gap-1">
        <p className="text-sm font-bold text-(--macros-link)">
          {left >= 0
            ? `${title} · about ${kcal(left)} left of ${kcal(data.targets.calories)}`
            : `${title} · ${kcal(-left)} over ${kcal(data.targets.calories)}`}
        </p>
        <h1 className="type-title tabular-nums">{kcal(summary.totals.calories)} kcal</h1>
        {data.usesDefaultTargets && (
          <p className="type-caption">
            Using a starting target.{' '}
            <Link href="/macros/settings" className="font-medium text-(--macros-link) underline">
              Set your own
            </Link>
          </p>
        )}
      </header>

      <MacrosCalorieBar
        eaten={summary.totals.calories}
        burned={burned}
        target={data.targets.calories}
      />

      <MacrosMacroBars totals={summary.totals} targets={data.targets} />

      {summary.meals.length === 0 && (
        <EmptyState
          icon={<SparklesIcon aria-hidden className="size-6 text-muted-foreground" />}
          title="Nothing logged yet"
          message="Snap a meal or type what you ate, and the AI counts it."
        />
      )}
      {MEALS.map((meal) => {
        const eaten = summary.meals.find((group) => group.meal === meal)
        if (!eaten) {
          return (
            isMainMeal(meal) && (
              <div key={meal} className="px-1">
                <MacrosMealGap day={dateKey} meal={meal} />
              </div>
            )
          )
        }
        const { entries, calories } = eaten
        return (
          <section key={meal} aria-label={MEAL_LABELS[meal]} className="flex flex-col gap-1">
            <h2 className="flex justify-between px-1 text-sm font-semibold">
              <span>{MEAL_LABELS[meal]}</span>
              <span className="text-muted-foreground tabular-nums">{kcal(calories)} kcal</span>
            </h2>
            <Card isDense as="ul" className="overflow-hidden">
              {entries.map((entry) => (
                <li key={entry.id} className="border-b last:border-b-0">
                  <ListRow
                    asChild
                    title={entry.name}
                    subtitle={describeEntry(entry)}
                    leading={
                      entry.photoUrl ? (
                        // A small signed thumbnail; the name already says what it is.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.photoUrl}
                          alt=""
                          loading="lazy"
                          className="size-10 shrink-0 rounded-md object-cover"
                        />
                      ) : undefined
                    }
                    trailing={
                      <span className="tabular-nums">{kcal(entry.nutrition.calories)}</span>
                    }
                  >
                    <button type="button" onClick={() => setEditing(entry)} />
                  </ListRow>
                </li>
              ))}
            </Card>
          </section>
        )
      })}

      {dateKey < today && <MacrosLeaveDayOut key={dateKey} day={dateKey} />}

      {/* Keeps the last meal clear of the button and the tab bar. */}
      <div aria-hidden className="h-16" />
      <div className="fixed right-0 left-(--sidebar-room,0px) bottom-above-bar z-10 mx-auto max-w-lg px-6 pb-3">
        <Button
          size="block"
          onClick={() => setIsLogging(true)}
          className="bg-(--macros-snap) text-(--macros-on-snap) shadow-md"
        >
          <CameraIcon aria-hidden />
          Snap a meal
        </Button>
      </div>

      <MacrosLogSheet
        open={isLogging}
        onOpenChange={setIsLogging}
        dateKey={dateKey}
        onPickSeveral={(files) => {
          setPhotos(files)
          setIsBatching(true)
        }}
      />
      <MacrosBatchSheet
        open={isBatching}
        onOpenChange={setIsBatching}
        dateKey={dateKey}
        photos={photos}
      />
      <MacrosEntrySheet entry={editing} onClose={() => setEditing(null)} />
    </main>
  )
}
