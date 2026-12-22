'use client'

import { useState } from 'react'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { addDays, startOfDay } from '../../domain/aligner-day.entity'
import { Button } from '@/lib/ui/button'
import { AlignerMonthCalendar } from './aligner-month-calendar.component'
import { AlignerWeekChart } from './aligner-week-chart.component'

const VIEWS = ['Week', 'Month'] as const
export type WearView = (typeof VIEWS)[number]

/** A tray picked on Progress: which view to open, and the day to open it on (its first day). */
export type WearFocus = { view: WearView; day: Date }

/** The last day of the seven from `day`, but never past today. */
export const weekEndFrom = (day: Date, now: Date) => {
  const end = addDays(startOfDay(day), 6)
  const today = startOfDay(now)
  return end > today ? today : end
}

type AlignerWearCardProps = {
  input: CalendarInput
  /** Opens on a tray's month or week; give the card a new `key` with each new focus. */
  focus?: WearFocus
}

/**
 * Wear time as the month calendar, which opens first, or seven days as bars: the last seven, or
 * a tray's first seven when one was picked in Your trays.
 */
export const AlignerWearCard = ({ input, focus }: AlignerWearCardProps) => {
  const [view, setView] = useState<WearView>(focus?.view ?? 'Month')
  return (
    <section
      aria-label="Wear time"
      className="flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="type-heading">Wear time</h2>
        <div role="group" aria-label="Show" className="flex gap-1">
          {VIEWS.map((option) => (
            <Button
              key={option}
              variant={view === option ? 'primary' : 'ghost'}
              aria-pressed={view === option}
              onClick={() => setView(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>
      {view === 'Month' ? (
        <AlignerMonthCalendar input={input} initialMonth={focus?.day} />
      ) : (
        <AlignerWeekChart
          treatment={input.treatment}
          breaks={input.breaks}
          now={input.now}
          endDay={focus ? weekEndFrom(focus.day, input.now) : undefined}
        />
      )}
    </section>
  )
}
