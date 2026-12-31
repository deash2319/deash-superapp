'use client'

import { DumbbellIcon, PlusIcon } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { FoodIcon } from '@/lib/food/food-plate'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { MEAL_LABELS } from '../../domain/macros.constants'
import { formatDayTitle, type DateKey } from '../../domain/macros-day.entity'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import type { TrailDay } from '../../domain/macros-trail.entity'
import { againstTarget } from './macros-trail-row.component'

const TIME = new Intl.DateTimeFormat('en-SG', { hour: 'numeric', minute: '2-digit' })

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
}

/** The day picked on the trail: its meals to fix, and a way to add what is missing. */
export const MacrosTrailDay = ({
  day,
  today,
  left,
  burnt,
  trainingHref,
  question,
  onEdit,
  onAdd,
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
      <ul className="flex flex-col">
        {day.entries.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => onEdit(entry)}
              className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-3 rounded-xl px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {entry.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- a signed address, already a small thumbnail
                <img src={entry.photoUrl} alt="" className="size-10 rounded-lg object-cover" />
              ) : (
                <FoodIcon parts={entry.parts ?? null} size={38} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{entry.name}</span>
                <span className="text-[13px] text-muted-foreground">
                  {MEAL_LABELS[entry.meal]}, {TIME.format(entry.eatenAt)}
                </span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block font-medium">
                  {Math.round(entry.nutrition.calories).toLocaleString('en-SG')}
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {Math.round(entry.nutrition.proteinG)} g
                </span>
              </span>
            </button>
          </li>
        ))}
        {burnt > 0 && (
          <li>
            <Link
              href={trainingHref}
              className="-mx-1.5 flex items-center gap-3 rounded-xl px-1.5 py-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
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
          </li>
        )}
      </ul>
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
