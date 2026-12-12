'use client'

import { CameraIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import {
  addDays,
  formatDay,
  formatHoursMinutes,
  formatTime,
  isSameDay,
  minutesBetween,
  startOfDay,
} from '../../domain/aligner-day.entity'
import { findOpenBreak } from '../../domain/aligner-out-break.entity'
import { fromTakenOn } from '../../domain/aligner-photo-checkin.entity'
import { trayInfo, weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { wearDay, type WearSegment } from '../../domain/aligner-wear-day.entity'
import { Button } from '@/lib/ui/button'
import { ListRow } from '@/lib/ui/list-row'
import {
  AlignerBreakSheet,
  type BreakSheetTarget,
} from '../components/aligner-break-sheet.component'
import { AlignerTitle } from '../components/aligner-title.component'
import { AlignerWearRing } from '../components/aligner-wear-ring.component'
import { useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const card = 'rounded-lg border bg-card p-4 text-card-foreground'

/** A new entry for a missed break: the last half hour today, or midday on a past day. */
const suggestedBreak = (day: Date, now: Date, isToday: boolean): BreakSheetTarget => {
  const startedAt = isToday ? new Date(now.getTime() - 30 * 60_000) : new Date(day)
  if (!isToday) startedAt.setHours(12, 0, 0, 0)
  return { id: null, startedAt, endedAt: new Date(startedAt.getTime() + 30 * 60_000) }
}

/** The wear for one day, the button to take aligners out or put them back, and the tray. */
export const AlignerTodayScreen = () => {
  const { treatment, breaks, checkins, dispatch } = useAlignerTreatment()
  const now = useAlignerNow()
  const [daysBack, setDaysBack] = useState(0)
  const [sheet, setSheet] = useState<BreakSheetTarget | null>(null)

  const day = addDays(startOfDay(now), -daysBack)
  const isToday = daysBack === 0
  const isFirstDay = day <= startOfDay(treatment.startedAt)
  const wear = wearDay({ day, treatmentStartedAt: treatment.startedAt, breaks, now })
  const openBreak = findOpenBreak(breaks)
  const tray = trayInfo(treatment, now)
  const week = weekOfTreatment(treatment, now)
  const hasPhotosThisWeek = checkins.some(
    (checkin) => weekOfTreatment(treatment, fromTakenOn(checkin.takenOn)) === week,
  )

  const editSegment = (segment: WearSegment) => {
    const outBreak = breaks.find((item) => item.id === segment.breakId)
    if (!outBreak?.endedAt) return
    setSheet({ id: outBreak.id, startedAt: outBreak.startedAt, endedAt: outBreak.endedAt })
  }

  return (
    <div className="flex flex-col gap-6">
      <AlignerTitle
        title={isToday ? 'Today' : formatDay(day)}
        subtitle={`Week ${weekOfTreatment(treatment, day)} · Tray ${treatment.currentTray}`}
      />

      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous day"
          disabled={isFirstDay}
          onClick={() => setDaysBack(daysBack + 1)}
        >
          <ChevronLeftIcon />
        </Button>
        <AlignerWearRing wornMinutes={wear.wornMinutes} goalHours={treatment.goalHours} />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next day"
          disabled={isToday}
          onClick={() => setDaysBack(daysBack - 1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        {isToday && (
          <Button
            size="block"
            variant={openBreak ? 'primary' : 'secondary'}
            onClick={() => dispatch({ type: 'toggleOut', now })}
          >
            {openBreak ? 'Put aligners back in' : 'Take aligners out'}
          </Button>
        )}
        {isToday && openBreak && (
          <p role="status" className="text-center type-caption">
            Out for {formatHoursMinutes(minutesBetween(openBreak.startedAt, now))}
          </p>
        )}
        <Button variant="ghost" onClick={() => setSheet(suggestedBreak(day, now, isToday))}>
          Add missed time out
        </Button>
      </div>

      {isToday && !hasPhotosThisWeek && (
        <Link
          href="/aligner/photos"
          className="flex items-center gap-3 rounded-lg bg-(--aligner-highlight-soft) p-4 text-(--aligner-highlight-text)"
        >
          <CameraIcon aria-hidden className="size-5 shrink-0" />
          <span className="font-medium">Week {week} photos are still to take</span>
        </Link>
      )}

      <section className={card} aria-label="Current tray">
        <p className="font-bold">
          Tray {treatment.currentTray} of {treatment.totalTrays}
        </p>
        <p className="type-caption">
          Day {tray.day} of {tray.plannedDays} · next change {formatDay(tray.nextChange)}
        </p>
      </section>

      <section aria-label="Sessions" className="flex flex-col">
        <h2 className="type-heading">Sessions</h2>
        {wear.segments.length === 0 && (
          <p className="py-4 type-caption">Nothing tracked on this day.</p>
        )}
        <ul className="-mx-4 divide-y">
          {wear.segments.toReversed().map((segment) => {
            const title = segment.kind === 'in' ? 'Worn' : 'Out'
            const subtitle = `${formatTime(segment.from)} – ${
              segment.isLive && isSameDay(segment.to, now) ? 'now' : formatTime(segment.to)
            }`
            const duration = formatHoursMinutes(minutesBetween(segment.from, segment.to))
            const trailing = <span className="type-caption">{duration}</span>
            const canEdit = segment.kind === 'out' && !segment.isLive
            return (
              <li key={`${segment.kind}-${segment.from.getTime()}`}>
                {canEdit ? (
                  <ListRow asChild title={title} subtitle={subtitle} trailing={trailing}>
                    <button type="button" onClick={() => editSegment(segment)} />
                  </ListRow>
                ) : (
                  <ListRow title={title} subtitle={subtitle} trailing={trailing} />
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <AlignerBreakSheet target={sheet} onClose={() => setSheet(null)} />
    </div>
  )
}
