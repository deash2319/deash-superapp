'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  calendarMonth,
  goalCount,
  ratingLabels,
  trayColour,
  type CalendarDay,
  type CalendarInput,
} from '../../domain/aligner-calendar.entity'
import { addDays, formatShortDay, isSameDay, toDateKey } from '../../domain/aligner-day.entity'
import { Button } from '@/lib/ui/button'
import { AlignerCalendarDay, bandEdges } from './aligner-calendar-day.component'
import { AlignerDayFace } from './aligner-day-face.component'

const DAYS_IN_WEEK = 7

/** Any Monday will do: only its weekday names are read. */
const A_MONDAY = new Date(2024, 0, 1)
const WEEKDAYS = Array.from({ length: DAYS_IN_WEEK }, (_, index) =>
  formatShortDay(addDays(A_MONDAY, index)),
)

const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1)
const moveMonth = (month: Date, by: number) =>
  new Date(month.getFullYear(), month.getMonth() + by, 1)

/** The month's cells cut into rows of seven, the last one filled out with blanks. */
const toRows = (cells: (CalendarDay | null)[]) => {
  const padded = [
    ...cells,
    ...Array.from(
      { length: (DAYS_IN_WEEK - (cells.length % DAYS_IN_WEEK)) % DAYS_IN_WEEK },
      () => null,
    ),
  ]
  return Array.from({ length: padded.length / DAYS_IN_WEEK }, (_, row) =>
    padded.slice(row * DAYS_IN_WEEK, (row + 1) * DAYS_IN_WEEK),
  )
}

type AlignerMonthCalendarProps = {
  input: CalendarInput
  /** The month to open on, such as a tray's first day; this month when left out. */
  initialMonth?: Date
}

/**
 * A month of faces on tray bands, from the month treatment started to this one. Each day of the
 * treatment opens on Today. The legend always uses the tray in use now (Deon, 22 Dec).
 */
export const AlignerMonthCalendar = ({ input, initialMonth }: AlignerMonthCalendarProps) => {
  const { treatment, now } = input
  const thisMonth = firstOfMonth(now)
  const firstMonth = firstOfMonth(treatment.startedAt)
  const [month, setMonth] = useState(() => {
    if (!initialMonth) return thisMonth
    const asked = firstOfMonth(initialMonth)
    if (asked < firstMonth) return firstMonth
    return asked > thisMonth ? thisMonth : asked
  })
  const cells = calendarMonth(input, month)
  const { onGoal, rated } = goalCount(cells)
  const labels = ratingLabels(treatment.goalHours)

  const hrefFor = (day: CalendarDay) => {
    if (day.face === 'outside') return undefined
    return isSameDay(day.date, now) ? '/aligner' : `/aligner?day=${toDateKey(day.date)}`
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          disabled={month <= firstMonth}
          onClick={() => setMonth(moveMonth(month, -1))}
        >
          <ChevronLeftIcon />
        </Button>
        <div className="text-center">
          <p className="font-semibold" aria-live="polite">
            {month.toLocaleDateString([], { month: 'long', year: 'numeric' })}
          </p>
          <p className="type-caption">
            {rated === 0 ? 'No finished days yet' : `${onGoal} of ${rated} days on goal`}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          disabled={month >= thisMonth}
          onClick={() => setMonth(moveMonth(month, 1))}
        >
          <ChevronRightIcon />
        </Button>
      </div>

      <div aria-hidden className="grid grid-cols-7 text-center type-caption">
        {WEEKDAYS.map((weekday, index) => (
          <span key={index}>{weekday}</span>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        {toRows(cells).map((row, rowIndex) => {
          const edges = bandEdges(row)
          return (
            <div key={rowIndex} className="grid grid-cols-7">
              {row.map((day, index) =>
                day ? (
                  <AlignerCalendarDay
                    key={day.date.getTime()}
                    day={day}
                    goalHours={treatment.goalHours}
                    isBandStart={edges[index]?.isBandStart ?? false}
                    isBandEnd={edges[index]?.isBandEnd ?? false}
                    href={hrefFor(day)}
                  />
                ) : (
                  <div key={`blank-${index}`} aria-hidden data-blank />
                ),
              )}
            </div>
          )
        })}
      </div>

      <ul
        aria-label="Key"
        data-tray-colour={trayColour(treatment.currentTray)}
        className="flex flex-wrap justify-center gap-x-4 gap-y-1 type-caption"
      >
        {(['goal', 'close', 'short'] as const).map((face) => (
          <li key={face} className="flex items-center gap-1.5">
            <AlignerDayFace face={face} />
            {labels[face]}
          </li>
        ))}
      </ul>
    </div>
  )
}
