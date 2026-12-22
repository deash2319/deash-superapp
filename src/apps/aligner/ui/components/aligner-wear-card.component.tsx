'use client'

import { useState } from 'react'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { Button } from '@/lib/ui/button'
import { AlignerMonthCalendar } from './aligner-month-calendar.component'
import { AlignerWeekChart } from './aligner-week-chart.component'

const VIEWS = ['Week', 'Month'] as const
type WearView = (typeof VIEWS)[number]

type AlignerWearCardProps = { input: CalendarInput }

/** Wear time as the month calendar, which opens first, or the last seven days as bars. */
export const AlignerWearCard = ({ input }: AlignerWearCardProps) => {
  const [view, setView] = useState<WearView>('Month')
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
        <AlignerMonthCalendar input={input} />
      ) : (
        <AlignerWeekChart treatment={input.treatment} breaks={input.breaks} now={input.now} />
      )}
    </section>
  )
}
