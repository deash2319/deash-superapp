'use client'

import { alignerChanges } from '../../server/aligner.container'
import { CameraIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import {
  addDays,
  daysBetween,
  formatDay,
  formatHoursMinutes,
  minutesBetween,
  startOfDay,
} from '../../domain/aligner-day.entity'
import { dayFromKey, timeOutLeft } from '../../domain/aligner-calendar.entity'
import { endBreak, findOpenBreak } from '../../domain/aligner-out-break.entity'
import { fromTakenOn } from '../../domain/aligner-photo-checkin.entity'
import { trayOnDay } from '../../domain/aligner-tray-change.entity'
import { trayInfo, weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { wearDay, type WearSegment } from '../../domain/aligner-wear-day.entity'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { GlassPanel } from '@/lib/ui/glass-panel'
import {
  AlignerBreakSheet,
  type BreakSheetTarget,
} from '../components/aligner-break-sheet.component'
import { AlignerPutBackSheet, asksWhenBackIn } from '../components/aligner-put-back-sheet.component'
import { AlignerSessions } from '../components/aligner-sessions.component'
import { AlignerTimeLeft } from '../components/aligner-time-left.component'
import { AlignerTitle } from '../components/aligner-title.component'
import { AlignerWearRing } from '../components/aligner-wear-ring.component'
import { AlignerWeekStrip } from '../components/aligner-week-strip.component'
import { freshNow, useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const card = 'border p-4'

/** A new entry for a missed break: the last half hour today, or midday on a past day. */
const suggestedBreak = (day: Date, now: Date, isToday: boolean): BreakSheetTarget => {
  const startedAt = isToday ? new Date(now.getTime() - 30 * 60_000) : new Date(day)
  if (!isToday) startedAt.setHours(12, 0, 0, 0)
  return { id: null, startedAt, endedAt: new Date(startedAt.getTime() + 30 * 60_000) }
}

type AlignerTodayScreenProps = {
  /** `YYYY-MM-DD` from `?day=`, to open that day; a day outside the treatment opens today. */
  day?: string
}

/** The wear for one day, the button to take aligners out or put them back, and the tray. */
export const AlignerTodayScreen = ({ day: dayKey }: AlignerTodayScreenProps) => {
  const { treatment, breaks, trayChanges, checkins, run, isReadOnly } = useAlignerTreatment()
  const now = useAlignerNow()
  const [daysBack, setDaysBack] = useState(() => {
    const opened = dayFromKey(dayKey, treatment, now)
    return opened ? daysBetween(opened, now) : 0
  })
  const [sheet, setSheet] = useState<BreakSheetTarget | null>(null)
  const [isToggling, setIsToggling] = useState(false)
  const [putBack, setPutBack] = useState<BreakSheetTarget | null>(null)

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

  const toggleAligners = async () => {
    const tappedAt = freshNow()
    // Read before the change: once saved, the break is no longer open.
    const ending = openBreak && endBreak(openBreak, tappedAt)
    // Off until it is saved: a second tap would open or close another break.
    setIsToggling(true)
    const isSaved = await run(
      (app) => app.toggleAligners(tappedAt),
      undefined,
      alignerChanges.toggleAligners(tappedAt),
    )
    setIsToggling(false)
    // A refused or offline change saved nothing, so there is no time to correct.
    if (isSaved && ending && asksWhenBackIn(ending)) setPutBack(ending)
  }

  const editSegment = (segment: WearSegment) => {
    const outBreak = breaks.find((item) => item.id === segment.breakId)
    if (!outBreak?.endedAt) return
    setSheet({ id: outBreak.id, startedAt: outBreak.startedAt, endedAt: outBreak.endedAt })
  }

  return (
    <GlassPanel className="flex flex-col gap-6">
      <AlignerTitle
        title={isToday ? 'Today' : formatDay(day)}
        subtitle={`Week ${weekOfTreatment(treatment, day)} · Tray ${trayOnDay(treatment, trayChanges, day, now)}`}
        canOpenSettings={!isReadOnly}
      />

      <AlignerWeekStrip input={{ treatment, breaks, trayChanges, now }} day={day} />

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

      {isToday && <AlignerTimeLeft minutes={timeOutLeft({ treatment, breaks, now })} />}

      <div className="flex flex-col gap-2">
        {isToday && !isReadOnly && (
          <Button
            size="block"
            variant={openBreak ? 'primary' : 'secondary'}
            disabled={isToggling}
            onClick={toggleAligners}
          >
            {openBreak ? 'Put aligners back in' : 'Take aligners out'}
          </Button>
        )}
        {isToday && openBreak && (
          <p role="status" className="text-center type-caption">
            Out for {formatHoursMinutes(minutesBetween(openBreak.startedAt, now))}
          </p>
        )}
        {!isReadOnly && (
          <Button variant="ghost" onClick={() => setSheet(suggestedBreak(day, now, isToday))}>
            Add missed time out
          </Button>
        )}
      </div>

      {isToday && !hasPhotosThisWeek && !isReadOnly && (
        <Link
          href="/aligner/photos"
          className="flex items-center gap-3 rounded-lg bg-(--aligner-highlight-soft) p-4 text-(--aligner-highlight-text)"
        >
          <CameraIcon aria-hidden className="size-5 shrink-0" />
          <span className="font-medium">Week {week} photos are still to take</span>
        </Link>
      )}

      <Card as="section" className={card} aria-label="Current tray">
        <p className="font-bold">
          Tray {treatment.currentTray} of {treatment.totalTrays}
        </p>
        <p className="type-caption">
          Day {tray.day} of {tray.plannedDays} · next change {formatDay(tray.nextChange)}
        </p>
      </Card>

      <AlignerSessions
        segments={wear.segments}
        now={now}
        onEdit={isReadOnly ? undefined : editSegment}
      />

      {!isReadOnly && <AlignerBreakSheet target={sheet} onClose={() => setSheet(null)} />}
      {!isReadOnly && <AlignerPutBackSheet target={putBack} onClose={() => setPutBack(null)} />}
    </GlassPanel>
  )
}
