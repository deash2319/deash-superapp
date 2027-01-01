'use client'

import { DumbbellIcon, PlusIcon } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { FoodIcon } from '@/lib/food/food-plate'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { MEAL_LABELS, MEALS } from '../../domain/macros.constants'
import { formatDayTitle, type DateKey } from '../../domain/macros-day.entity'
import { isMainMeal } from '../../domain/macros-day-mark.entity'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import type { TrailDay } from '../../domain/macros-trail.entity'
import { MacrosMealGap } from './macros-day-marks.component'
import { againstTarget } from './macros-trail-row.component'

type MacrosTrailDayProps = {
  day: TrailDay
  today: DateKey
  /** Left today, with exercise given back. */
  left: number
  burnt: number
  /** Where the day's training can be seen. */
  trainingHref: string
  /** A question about the day, when it looks half logged. */
  question: ReactNode
  onEdit: (entry: FoodEntry) => void
  onAdd: () => void
  /** After a meal was marked skipped, or that was taken back. */
  onMarked: () => void
}

const ROW =
  '-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-3 rounded-xl px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50'

const FoodButton = ({ entry, onEdit }: { entry: FoodEntry; onEdit: () => void }) => (
  <button type="button" onClick={onEdit} className={ROW}>
    {entry.photoUrl ? (
      // eslint-disable-next-line @next/next/no-img-element -- a signed address, already a small thumbnail
      <img src={entry.photoUrl} alt="" className="size-10 rounded-lg object-cover" />
    ) : (
      <FoodIcon parts={entry.parts ?? null} size={38} />
    )}
    <span className="min-w-0 flex-1 truncate font-medium">{entry.name}</span>
    <span className="text-right tabular-nums">
      <span className="block font-medium">
        {Math.round(entry.nutrition.calories).toLocaleString('en-SG')}
      </span>
      <span className="text-[13px] text-muted-foreground">
        {Math.round(entry.nutrition.proteinG)} g
      </span>
    </span>
  </button>
)

/** The day picked on the trail: its foods by meal, to fix, and a way to add what is missing. */
export const MacrosTrailDay = ({
  day,
  today,
  left,
  burnt,
  trainingHref,
  question,
  onEdit,
  onAdd,
  onMarked,
}: MacrosTrailDayProps) => {
  const isToday = day.dateKey === today
  const summary = isToday
    ? `${Math.abs(left).toLocaleString('en-SG')} ${left < 0 ? 'over' : 'left'}`
    : day.isCounted
      ? againstTarget(day.to - day.from)
      : ''
  return (
    <Card
      isDense
      as="section"
      aria-label="Picked day"
      className="flex min-h-0 flex-col gap-2 overflow-y-auto px-4.5 py-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl">{formatDayTitle(day.dateKey, today)}</h2>
        <p className="text-muted-foreground">{summary}</p>
      </div>
      {question}
      {MEALS.map((meal) => {
        const eaten = day.entries.filter((entry) => entry.meal === meal)
        if (eaten.length === 0) {
          return (
            isMainMeal(meal) && (
              <MacrosMealGap key={meal} day={day.dateKey} meal={meal} onChanged={onMarked} />
            )
          )
        }
        return (
          <section key={meal} aria-label={MEAL_LABELS[meal]}>
            <h3 className="text-sm font-semibold">{MEAL_LABELS[meal]}</h3>
            <ul className="flex flex-col">
              {eaten.map((entry) => (
                <li key={entry.id}>
                  <FoodButton entry={entry} onEdit={() => onEdit(entry)} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {burnt > 0 && (
        <Link href={trainingHref} className={ROW}>
          <span className="grid size-10 place-items-center rounded-lg bg-secondary">
            <DumbbellIcon aria-hidden className="size-5" />
          </span>
          <span className="flex-1">
            <span className="block font-medium">Exercise</span>
            <span className="text-[13px] text-muted-foreground">See it in Fitness</span>
          </span>
          <span className="text-right">
            <span className="block font-medium">−{burnt.toLocaleString('en-SG')}</span>
            <span className="text-[13px] text-muted-foreground">burnt</span>
          </span>
        </Link>
      )}
      {day.entries.length === 0 && (
        <p className="text-muted-foreground">Nothing is logged for this day.</p>
      )}
      <Button className="mt-auto shrink-0" onClick={onAdd}>
        <PlusIcon aria-hidden />
        Add food
      </Button>
    </Card>
  )
}
