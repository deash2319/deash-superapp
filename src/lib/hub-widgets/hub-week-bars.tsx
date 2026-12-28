'use client'

import Link from 'next/link'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { shortDay, weekday } from './hub-day-label'
import { useHubWidget } from './hub-widget.provider'
import { HubWidgetCard } from './hub-widget-card'

/** One day's number for one person; null when there is nothing to count. */
export type BarValue = number | null
export type WeekBarsDay = { day: string; own: BarValue; other: BarValue }

type HubWeekBarsProps = {
  title: string
  /** Whose colour the bars take. */
  appSlug: string
  days: readonly WeekBarsDay[]
  /** The other person, when there is one to show. */
  otherName: string | null
  /** Said of a day with nothing to count, such as "nothing logged". */
  emptyWords: string
  /** Said of a day that adds up to nothing, such as a workout with no estimate. */
  zeroWords?: string
}

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')

const share = (value: BarValue, top: number) => `${((value ?? 0) / top) * 100}%`

/**
 * Seven days of calories. Your bar is solid in the app's colour. "Show …" lays the other person's
 * over it in stripes, so the two are told apart without colour; the choice is kept with the
 * widget. The line above the bars reads out the day tapped, pointed at or focused, today at first.
 */
export const HubWeekBars = ({
  title,
  appSlug,
  days,
  otherName,
  emptyWords,
  zeroWords = '0 kcal',
}: HubWeekBarsProps) => {
  const { options, setOptions } = useHubWidget()
  const [picked, setPicked] = useState<string | null>(null)
  const last = days.at(-1)?.day
  const read = days.find(({ day }) => day === (picked ?? last))
  const isBoth = otherName !== null && options.showOther === true
  const top = Math.max(
    1,
    ...days.flatMap(({ own, other }) => [own ?? 0, isBoth ? (other ?? 0) : 0]),
  )

  const words = (value: BarValue) =>
    value === null ? emptyWords : value === 0 ? zeroWords : `${kcal(value)} kcal`
  const dayWords = (day: string) => (day === last ? 'Today' : shortDay(day))
  const label = ({ day, own, other }: WeekBarsDay) =>
    `${dayWords(day)}: you, ${words(own)}${isBoth ? `; ${otherName}, ${words(other)}` : ''}`

  return (
    <HubWidgetCard
      title={title}
      action={
        otherName !== null && (
          <button
            type="button"
            role="switch"
            aria-checked={isBoth}
            onClick={() => setOptions({ showOther: !isBoth })}
            className="-my-2 flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-[13px] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            Show {otherName}
            <span
              aria-hidden
              className={cn(
                'flex h-5 w-9 items-center rounded-full border border-input p-0.5 transition-colors',
                isBoth && 'justify-end border-transparent bg-primary',
              )}
            >
              <span
                className={cn(
                  'size-3.5 rounded-full',
                  isBoth ? 'bg-primary-foreground' : 'bg-(--hub-muted)',
                )}
              />
            </span>
          </button>
        )
      }
    >
      <p className="mt-1 text-sm text-(--hub-muted)">
        {read && (
          <>
            {dayWords(read.day)} ·{' '}
            <span className="font-bold text-(--hub-ink)">{words(read.own)}</span>
            {isBoth && ` · ${otherName} ${words(read.other)}`}
          </>
        )}
      </p>
      <ul className="mt-3 flex min-h-28 flex-1 gap-2">
        {days.map((entry) => (
          <li key={entry.day} className="flex min-w-0 flex-1">
            <button
              type="button"
              aria-label={label(entry)}
              onClick={() => setPicked(entry.day)}
              onPointerEnter={() => setPicked(entry.day)}
              onPointerLeave={() => setPicked(null)}
              onFocus={() => setPicked(entry.day)}
              onBlur={() => setPicked(null)}
              className="group/bar flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span data-app={appSlug} className="hub-bars">
                <span className="hub-bar" style={{ height: share(entry.own, top) }} />
                {isBoth && (
                  <span
                    className="hub-bar hub-bar-other"
                    style={{ height: share(entry.other, top) }}
                  />
                )}
              </span>
              <span
                className={cn(
                  'text-[13px] text-(--hub-muted)',
                  entry.day === last && 'font-bold text-(--hub-ink)',
                )}
              >
                {weekday(entry.day).slice(0, 2)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex min-h-6 items-center gap-4 text-[13px] text-(--hub-muted)">
        {isBoth && (
          <>
            <span className="flex items-center gap-1.5" data-app={appSlug}>
              <span aria-hidden className="hub-bar-key" />
              You
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="hub-bar-key hub-bar-other" />
              {otherName}
            </span>
          </>
        )}
        <Link
          href={`/${appSlug}`}
          className="ml-auto rounded-md font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          Open<span className="sr-only"> {title}</span>
        </Link>
      </div>
    </HubWidgetCard>
  )
}
