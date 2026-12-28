'use client'

import { ChevronRightIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  trayColour,
  trayRecaps,
  type CalendarInput,
  type TrayRecap,
} from '../../domain/aligner-calendar.entity'
import { startOfDay } from '../../domain/aligner-day.entity'
import { trayInfo } from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { AlignerTrayCount } from './aligner-tray-count.component'
import type { WearFocus } from './aligner-wear-card.component'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** `1280` minutes → `21.3h a day`. */
export const formatDailyAverage = (minutes: number) => `${(minutes / 60).toFixed(1)}h a day`

/** How a finished tray went: its days, the days on goal and the daily average, as parts. */
export const recapParts = ({
  daysWorn,
  daysOnGoal,
  averageMinutes,
}: Omit<TrayRecap, 'firstDay'>) =>
  averageMinutes === null
    ? { days: plural(daysWorn, 'day'), average: 'Nothing logged' }
    : {
        days: `${plural(daysWorn, 'day')} · ${daysOnGoal} on goal`,
        average: formatDailyAverage(averageMinutes),
      }

type AlignerTrayListProps = {
  input: CalendarInput
  /** Left out while viewing someone else's treatment, so the total can't be changed. */
  onChangeTotal?: (by: number) => void
  /**
   * Opens a tray's week or month in the wear card. With it, each tray row is a button with
   * View week and View month (feedback, 22 Dec); without it the rows only show.
   */
  onView?: (focus: WearFocus) => void
}

const row = 'flex items-center gap-3 py-2'
const rowButton = `${row} w-full min-h-11 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded-md`

/** The tray in use, then how each earlier tray went, newest first, and the total trays. */
export const AlignerTrayList = ({ input, onChangeTotal, onView }: AlignerTrayListProps) => {
  const { treatment, now } = input
  const tray = trayInfo(treatment, now)
  const allRecaps = trayRecaps(input)
  const recaps = allRecaps.filter(({ tray: number }) => number !== treatment.currentTray)
  // The tray in use has no finished day on the day it went in, so it starts today then.
  const currentFirstDay =
    allRecaps.find(({ tray: number }) => number === treatment.currentTray)?.firstDay ??
    startOfDay(now)
  const [picked, setPicked] = useState<{ tray: number; firstDay: Date } | null>(null)

  const view = (choice: WearFocus['view']) => {
    if (!picked || !onView) return
    onView({ view: choice, day: picked.firstDay })
    setPicked(null)
  }

  /** The row's content, inside a button when a tray can be opened in the calendar. */
  const rowFor = (number: number, firstDay: Date, content: ReactNode) =>
    onView ? (
      <button
        type="button"
        className={rowButton}
        aria-haspopup="dialog"
        onClick={() => setPicked({ tray: number, firstDay })}
      >
        {content}
        <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </button>
    ) : (
      <div className={row}>{content}</div>
    )

  const dot = (number: number) => (
    <span
      aria-hidden
      data-tray-colour={trayColour(number)}
      className="size-3 shrink-0 rounded-full bg-(--tray-full)"
    />
  )

  return (
    <section
      aria-label="Your trays"
      className="flex flex-col gap-1 rounded-lg border bg-card p-4 text-card-foreground"
    >
      <h2 className="type-heading">Your trays</h2>
      <ul className="flex flex-col divide-y">
        <li>
          {rowFor(
            treatment.currentTray,
            currentFirstDay,
            <>
              {dot(treatment.currentTray)}
              <span className="font-semibold">Tray {treatment.currentTray}</span>
              <span className="flex-1 type-caption">
                Day {tray.day} of {tray.plannedDays}
              </span>
              <span className="type-caption font-medium">In now</span>
            </>,
          )}
        </li>
        {recaps.map((recap) => {
          const { days, average } = recapParts(recap)
          return (
            <li key={recap.tray}>
              {rowFor(
                recap.tray,
                recap.firstDay,
                <>
                  {dot(recap.tray)}
                  <span className="font-semibold">Tray {recap.tray}</span>
                  <span className="flex-1 type-caption">{days}</span>
                  <span className="type-caption">{average}</span>
                </>,
              )}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-col gap-3 border-t pt-3">
        <AlignerTrayCount treatment={treatment} onChange={onChangeTotal} />
      </div>
      {onView && (
        <Sheet
          open={picked !== null}
          onOpenChange={(isOpen) => !isOpen && setPicked(null)}
          title={picked ? `Tray ${picked.tray}` : 'Tray'}
          description="Show this tray's wear time in the calendar."
        >
          <div className="flex flex-col gap-2">
            <Button size="block" variant="secondary" onClick={() => view('Week')}>
              View week
            </Button>
            <Button size="block" variant="secondary" onClick={() => view('Month')}>
              View month
            </Button>
          </div>
        </Sheet>
      )}
    </section>
  )
}
