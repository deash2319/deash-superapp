'use client'

import { useState, type ReactNode } from 'react'
import {
  COUNTED_KINDS,
  FOOD_KIND_LABELS,
  foodKindColor,
  SERVED_IN_LABELS,
} from '@/lib/food/food-look'
import { FoodIcon } from '@/lib/food/food-plate'
import { supabaseEnv } from '@/lib/supabase/env'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { DesktopPage } from '@/lib/ui/desktop-page'
import { Input } from '@/lib/ui/input'
import { SheetsOnTheRight } from '@/lib/ui/sheet'
import { useSize } from '@/lib/ui/use-size.hook'
import { cn } from '@/lib/utils'
import { MEAL_LABELS, MEALS, SERVED_IN, type FoodKind } from '../../domain/macros.constants'
import { addDaysToKey, fromDateKey, toDateKey, type DateKey } from '../../domain/macros-day.entity'
import { skippedOn } from '../../domain/macros-day-mark.entity'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import { matchesTrail, trailWeeks } from '../../domain/macros-trail.entity'
import { MacrosEntrySheet } from '../components/macros-entry-sheet.component'
import { MacrosLogSheet } from '../components/macros-log-sheet.component'
import { DAYS_LOADED, MacrosStore } from '../components/macros-store.component'
import { MacrosTrailDay } from '../components/macros-trail-day.component'
import {
  againstTarget,
  MacrosTrailRow,
  TRAIL_COLUMNS,
} from '../components/macros-trail-row.component'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'

/** What the page around the trail knows about days: which count, and what they come to. */
export type TrailJudge = {
  /** Against target; null for a day that isn't counted. */
  netOf: (day: DateKey) => number | null
  /** Days the person left out. */
  isLeftOut: (day: DateKey) => boolean
  /** Days with little or nothing logged. */
  needsLook: (day: DateKey) => boolean
  /** What to ask about such a day, shown when it is picked. */
  questionFor: (day: DateKey) => ReactNode
}

type MacrosTrailScreenProps = {
  /** The page's own switch between histories, beside the title. */
  tabs: ReactNode
  judge: TrailJudge
  /** Where a day's training can be seen. */
  trainingHref: string
  /** Opens on this day; today when left out. */
  day?: DateKey | null
  /** After a food was added, changed or deleted, or a meal marked skipped. */
  onChanged: () => void
  /** For tests: sample data in place of the database. */
  start?: 'database' | 'sample'
}

const SHORT_DAY = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short' })
const shortDay = (key: DateKey) => SHORT_DAY.format(fromDateKey(key))

/**
 * Every day of eating as a trail, newest first, for a laptop: Health shows it as its Macros
 * history (ADR-0028). It loads more days as they are asked for.
 */
export const MacrosTrailScreen = ({
  start = supabaseEnv() ? 'database' : 'sample',
  ...props
}: MacrosTrailScreenProps) => {
  const [days, setDays] = useState(DAYS_LOADED)
  return (
    <MacrosStore start={start} days={days}>
      <Trail {...props} days={days} onOlder={() => setDays(days + DAYS_LOADED)} />
    </MacrosStore>
  )
}

const chip = (isOn: boolean) =>
  cn(
    'h-8.5 rounded-full px-3.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    isOn ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
  )

const Trail = ({
  tabs,
  judge,
  trainingHref,
  day: firstDay,
  onChanged,
  days,
  onOlder,
}: Omit<MacrosTrailScreenProps, 'start'> & { days: number; onOlder: () => void }) => {
  const { data } = useMacrosStore()
  const today = useMacrosToday()
  const { ref, size } = useSize<HTMLDivElement>({ width: 900, height: 600 })
  const [picked, setPicked] = useState<DateKey>(firstDay && firstDay <= today ? firstDay : today)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<FoodKind | null>(null)
  const [isLooking, setIsLooking] = useState(false)
  const [editing, setEditing] = useState<FoodEntry | null>(null)
  const [isAdding, setIsAdding] = useState(false)

  const loadedFrom = addDaysToKey(today, -(days - 1))
  const first = data.entries.reduce(
    (earliest, entry) => (entry.eatenOn < earliest ? entry.eatenOn : earliest),
    today,
  )
  // More may exist only when the days loaded were filled to the edge.
  const mayHaveOlder = first <= addDaysToKey(loadedFrom, 7)
  const weeks = trailWeeks({
    entries: data.entries,
    since: picked < first ? picked : first,
    today,
    netOf: judge.netOf,
  })
  const totals = weeks.flatMap((week) => week.days.map((day) => day.to))
  const range = [Math.min(-500, ...totals), Math.max(100, ...totals)] as const
  const isFiltered = search.trim() !== '' || kind !== null
  const matches = (entry: FoodEntry) => matchesTrail(entry, { search, kind })
  const found = isFiltered ? data.entries.filter(matches) : []
  const burntOn = (dateKey: DateKey) =>
    data.burns
      .filter((burn) => toDateKey(burn.burnedAt) === dateKey)
      .reduce((sum, burn) => sum + burn.kcal, 0)
  const open = weeks.flatMap((week) => week.days).find((day) => day.dateKey === picked)
  const eatenToday = weeks[0]?.days.find((day) => day.dateKey === today)?.calories ?? 0
  const shownWeeks = isLooking
    ? weeks
        .map((week) => ({ ...week, days: week.days.filter((day) => judge.needsLook(day.dateKey)) }))
        .filter((week) => week.days.length > 0)
    : weeks
  // The row's padding and its other three columns.
  const mealsWidth = Math.max(120, (size?.width ?? 0) - 40 - 72 - 104 - 112)

  return (
    <DesktopPage
      title="History"
      titleClassName="text-xl font-medium"
      className="h-dvh min-h-[40rem] flex-none gap-3.5 pt-6 pb-6"
      extra={
        <div className="-ml-3 flex flex-wrap items-center gap-2.5">
          {tabs}
          <Input
            type="search"
            aria-label="Search meals"
            placeholder="Search meals"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-9.5 w-64 rounded-xl bg-card text-sm"
          />
          {isFiltered && (
            <p role="status" className="text-sm text-muted-foreground">
              {found.length} {found.length === 1 ? 'meal' : 'meals'}, about{' '}
              {Math.round(
                found.reduce((sum, entry) => sum + entry.nutrition.calories, 0),
              ).toLocaleString('en-SG')}{' '}
              kcal
            </p>
          )}
        </div>
      }
      action={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={!isLooking}
            onClick={() => setIsLooking(false)}
            className={chip(!isLooking)}
          >
            All days
          </button>
          <button
            type="button"
            aria-pressed={isLooking}
            onClick={() => setIsLooking(true)}
            className={chip(isLooking)}
          >
            Needs a look
          </button>
          <AppThemePill className="ml-2" />
        </div>
      }
    >
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_19.5rem] gap-3.5 xl:grid-cols-[minmax(0,1fr)_21.75rem]">
        <Card
          isDense
          as="section"
          aria-label="Days"
          className="flex min-h-0 flex-col overflow-hidden"
        >
          <div ref={ref} className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
            {shownWeeks.length === 0 && (
              <p className="p-6 text-muted-foreground">
                Every day in the last {days} days looks complete.
              </p>
            )}
            {size &&
              shownWeeks.map((week) => (
                <section key={week.monday} aria-label={`Week of ${shortDay(week.monday)}`}>
                  <div
                    className={`${TRAIL_COLUMNS} sticky top-0 z-10 border-b bg-popover py-2 text-sm`}
                  >
                    <div className="col-span-2">
                      <h2 className="font-semibold">
                        {shortDay(week.monday)} – {shortDay(addDaysToKey(week.monday, 6))}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {week.counted} of 7 days counted
                      </p>
                    </div>
                    <div
                      aria-hidden
                      className="grid grid-cols-4 text-center text-xs xl:text-[13px] text-muted-foreground"
                    >
                      {MEALS.map((meal) => (
                        <span key={meal}>{MEAL_LABELS[meal]}</span>
                      ))}
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <p className="font-medium">{againstTarget(week.total)}</p>
                      {week.counted > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {againstTarget(week.average)} a day
                        </p>
                      )}
                    </div>
                  </div>
                  {week.days.map((day) => (
                    <MacrosTrailRow
                      key={day.dateKey}
                      day={day}
                      today={today}
                      isOpen={day.dateKey === picked}
                      mealsWidth={mealsWidth}
                      burnt={burntOn(day.dateKey)}
                      skipped={skippedOn(data.marks, day.dateKey)}
                      isLeftOut={judge.isLeftOut(day.dateKey)}
                      range={range}
                      isFirstOfWeek={day.dateKey === week.monday}
                      matches={matches}
                      onOpen={() => setPicked(day.dateKey)}
                    />
                  ))}
                </section>
              ))}
            {mayHaveOlder && (
              <div className="p-4 text-center">
                <Button variant="secondary" onClick={onOlder}>
                  Show older days
                </Button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-t px-4 py-2 text-[13px]">
            {COUNTED_KINDS.map((one) => (
              <button
                key={one}
                type="button"
                aria-pressed={kind === one}
                onClick={() => setKind(kind === one ? null : one)}
                className="flex h-8 items-center gap-2 rounded-full px-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                <i
                  className="size-3 rounded-full border border-foreground/40"
                  style={{ background: foodKindColor(one) }}
                />
                {FOOD_KIND_LABELS[one]}
              </button>
            ))}
            <p className="ml-auto flex items-center gap-3 text-muted-foreground">
              {SERVED_IN.map((servedIn) => (
                <span key={servedIn} className="flex items-center gap-1">
                  <FoodIcon size={22} parts={[{ kind: 'carbs', servedIn, grams: 1 }]} />
                  {SERVED_IN_LABELS[servedIn]}
                </span>
              ))}
              <span className="flex items-center gap-1">
                <FoodIcon size={22} parts={null} />
                Not known
              </span>
            </p>
          </div>
        </Card>
        {open && (
          <MacrosTrailDay
            day={open}
            today={today}
            left={Math.round(data.targets.calories - eatenToday + burntOn(today))}
            burnt={burntOn(open.dateKey)}
            trainingHref={trainingHref}
            question={judge.questionFor(open.dateKey)}
            onEdit={setEditing}
            onAdd={() => setIsAdding(true)}
            onMarked={onChanged}
          />
        )}
      </div>
      <SheetsOnTheRight>
        <MacrosEntrySheet
          entry={editing}
          onClose={() => {
            setEditing(null)
            onChanged()
          }}
        />
        <MacrosLogSheet
          open={isAdding}
          dateKey={picked}
          onOpenChange={(isOpen) => {
            setIsAdding(isOpen)
            if (!isOpen) onChanged()
          }}
        />
      </SheetsOnTheRight>
    </DesktopPage>
  )
}
