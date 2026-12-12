'use client'

import { MinusIcon, PlusIcon } from 'lucide-react'
import {
  addDays,
  formatDay,
  formatHoursMinutes,
  formatShortDay,
  startOfDay,
} from '../../domain/aligner-day.entity'
import { trayInfo, treatmentProgress, weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { wearDay } from '../../domain/aligner-wear-day.entity'
import { Button } from '@/lib/ui/button'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'
import { AlignerTitle } from '../components/aligner-title.component'
import { useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const card = 'flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground'
const DAY_MINUTES = 24 * 60

/** The whole treatment, the tray in use, the last seven days and the trays left. */
export const AlignerProgressScreen = () => {
  const { treatment, breaks, dispatch } = useAlignerTreatment()
  const now = useAlignerNow()
  const progress = treatmentProgress(treatment)
  const tray = trayInfo(treatment, now)
  const isLastTray = treatment.currentTray >= treatment.totalTrays
  const goalMinutes = treatment.goalHours * 60

  const week = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(startOfDay(now), index - 6)
    const { wornMinutes } = wearDay({ day, treatmentStartedAt: treatment.startedAt, breaks, now })
    return { day, wornMinutes, isToday: index === 6 }
  })

  const nextTray = () => {
    const next = treatment.currentTray + 1
    if (!window.confirm(`Start tray ${next} now?`)) return
    dispatch({ type: 'startNextTray', now })
    toast(`Tray ${next} started`)
  }

  return (
    <div className="flex flex-col gap-6">
      <AlignerTitle title="Progress" subtitle={`Week ${weekOfTreatment(treatment, now)}`} />

      <section className={card} aria-label="Treatment">
        <div className="flex items-baseline justify-between">
          <h2 className="type-heading">
            Tray {treatment.currentTray} of {treatment.totalTrays}
          </h2>
          <span className="type-caption">{progress.percent}% done</span>
        </div>
        <div
          role="progressbar"
          aria-label="Treatment done"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-3 overflow-hidden rounded-full bg-(--aligner-track)"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </section>

      <section className={card} aria-label="This tray">
        <h2 className="type-heading">This tray</h2>
        <p className="type-caption">
          Day {tray.day} of {tray.plannedDays} · change on {formatDay(tray.nextChange)}
        </p>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => dispatch({ type: 'keepTrayLonger' })}
          >
            Keep 1 more day
          </Button>
          <Button className="flex-1" disabled={isLastTray} onClick={nextTray}>
            {isLastTray ? 'Last tray' : `Start tray ${treatment.currentTray + 1}`}
          </Button>
        </div>
      </section>

      <section className={card} aria-label="Last 7 days">
        <h2 className="type-heading">Last 7 days</h2>
        <ul className="relative flex h-40 items-end gap-2">
          <li
            aria-hidden
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-(--aligner-highlight)"
            style={{ bottom: `${(goalMinutes / DAY_MINUTES) * 100}%` }}
          />
          {week.map(({ day, wornMinutes, isToday }) => (
            <li
              key={day.getTime()}
              aria-label={`${formatDay(day)}: ${formatHoursMinutes(wornMinutes)}`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <div
                className={cn(
                  'w-full rounded-t-md',
                  isToday
                    ? 'bg-(--aligner-highlight)'
                    : wornMinutes >= goalMinutes
                      ? 'bg-primary'
                      : 'bg-(--aligner-short)',
                )}
                style={{ height: `${(wornMinutes / DAY_MINUTES) * 100}%` }}
              />
              <span aria-hidden className="type-caption">
                {formatShortDay(day)}
              </span>
            </li>
          ))}
        </ul>
        <p className="type-caption">Dashed line: your {treatment.goalHours}h goal</p>
      </section>

      <section className={card} aria-label="Trays">
        <div className="flex items-center justify-between">
          <h2 className="type-heading">Trays</h2>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="One tray fewer"
              disabled={treatment.totalTrays <= treatment.currentTray}
              onClick={() => dispatch({ type: 'changeTotalTrays', by: -1 })}
            >
              <MinusIcon />
            </Button>
            <span className="w-8 text-center font-bold" aria-live="polite">
              {treatment.totalTrays}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="One tray more"
              onClick={() => dispatch({ type: 'changeTotalTrays', by: 1 })}
            >
              <PlusIcon />
            </Button>
          </div>
        </div>
        <div aria-hidden className="flex flex-wrap gap-1.5">
          {Array.from({ length: treatment.totalTrays }, (_, index) => {
            const number = index + 1
            return (
              <span
                key={number}
                className={cn(
                  'size-3 rounded-full',
                  number < treatment.currentTray && 'bg-primary',
                  number === treatment.currentTray && 'bg-(--aligner-highlight)',
                  number > treatment.currentTray && 'bg-(--aligner-track)',
                )}
              />
            )
          })}
        </div>
        <p className="type-caption">
          {progress.traysDone} done · {treatment.totalTrays - treatment.currentTray} to go
        </p>
      </section>
    </div>
  )
}
