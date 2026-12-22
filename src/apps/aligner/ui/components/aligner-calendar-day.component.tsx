import Link from 'next/link'
import { cn } from '@/lib/utils'
import { ratingLabels, trayColour, type CalendarDay } from '../../domain/aligner-calendar.entity'
import { formatDay, formatHoursMinutes } from '../../domain/aligner-day.entity'
import { AlignerDayFace } from './aligner-day-face.component'

/** What a screen reader says for a day, such as "Tue 22 Dec, tray 3, 21h 10m, 20-22h". */
export const dayLabel = (day: CalendarDay, goalHours: number): string => {
  const date = formatDay(day.date)
  if (day.tray === null) return date
  const tray = `${date}, tray ${day.tray}`
  switch (day.face) {
    case 'goal':
    case 'close':
    case 'short':
      return `${tray}, ${formatHoursMinutes(day.wornMinutes)}, ${ratingLabels(goalHours)[day.face]}`
    case 'unlogged':
      return `${tray}, nothing logged`
    case 'partial':
      return `${tray}, treatment started`
    case 'today':
      return `${tray}, ${formatHoursMinutes(day.wornMinutes)} so far`
    default:
      return tray
  }
}

/**
 * Where each day's tray band starts and ends along one row: at the row's ends, and wherever the
 * tray changes. Blank cells and days outside the treatment have no band.
 */
export const bandEdges = (row: readonly (CalendarDay | null)[]) =>
  row.map((day, index) => {
    const trayOf = (other: CalendarDay | null | undefined) => other?.tray ?? null
    const tray = trayOf(day)
    return {
      isBandStart: tray !== null && trayOf(row[index - 1]) !== tray,
      isBandEnd: tray !== null && trayOf(row[index + 1]) !== tray,
    }
  })

type AlignerCalendarDayProps = {
  day: CalendarDay
  goalHours: number
  /** The tray's band is rounded where it starts and ends in a row. */
  isBandStart: boolean
  isBandEnd: boolean
  /** With it, the day is a link that opens it on Today. */
  href?: string
}

/** One calendar cell: the tray's band behind it, the day's face and the date. */
export const AlignerCalendarDay = ({
  day,
  goalHours,
  isBandStart,
  isBandEnd,
  href,
}: AlignerCalendarDayProps) => {
  const isInTreatment = day.tray !== null
  const className = cn(
    'flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 py-1',
    isInTreatment && 'bg-(--tray-band)',
    isInTreatment && isBandStart && 'rounded-l-full',
    isInTreatment && isBandEnd && 'rounded-r-full',
  )
  const content = (
    <>
      <AlignerDayFace face={day.face} />
      <span aria-hidden className="text-xs leading-none tabular-nums">
        {day.date.getDate()}
      </span>
    </>
  )
  const colour = isInTreatment ? { 'data-tray-colour': trayColour(day.tray ?? 1) } : {}
  const label = dayLabel(day, goalHours)

  if (href) {
    return (
      <Link href={href} aria-label={label} className={className} {...colour}>
        {content}
      </Link>
    )
  }
  return (
    <div role="img" aria-label={label} className={className} {...colour}>
      {content}
    </div>
  )
}
