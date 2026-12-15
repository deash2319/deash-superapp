'use client'

import { alignerChanges } from '../../server/aligner.container'
import { formatDay } from '../../domain/aligner-day.entity'
import { trayInfo, treatmentProgress, weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { AlignerTitle } from '../components/aligner-title.component'
import { AlignerTrayCount } from '../components/aligner-tray-count.component'
import { AlignerWeekChart } from '../components/aligner-week-chart.component'
import { useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const card = 'flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground'

/** The whole treatment, the tray in use, the last seven days and the trays left. */
export const AlignerProgressScreen = () => {
  const { treatment, breaks, run, isReadOnly } = useAlignerTreatment()
  const now = useAlignerNow()
  const progress = treatmentProgress(treatment)
  const tray = trayInfo(treatment, now)
  const isLastTray = treatment.currentTray >= treatment.totalTrays

  const nextTray = () => {
    const next = treatment.currentTray + 1
    if (!window.confirm(`Start tray ${next} now?`)) return
    void run(
      (app) => app.startNextTray(now),
      `Tray ${next} started`,
      alignerChanges.startNextTray(now),
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <AlignerTitle
        title="Progress"
        subtitle={`Week ${weekOfTreatment(treatment, now)}`}
        canOpenSettings={!isReadOnly}
      />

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
        {/* Smaller than the other headings, as Ash asked in feedback. */}
        <h2 className="text-sm font-semibold">This tray</h2>
        <p className="type-caption">
          Day {tray.day} of {tray.plannedDays} · change on {formatDay(tray.nextChange)}
        </p>
        {!isReadOnly && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() =>
                run((app) => app.keepTrayLonger(), undefined, alignerChanges.keepTrayLonger())
              }
            >
              Keep 1 more week
            </Button>
            <Button className="flex-1" disabled={isLastTray} onClick={nextTray}>
              {isLastTray ? 'Last tray' : `Start tray ${treatment.currentTray + 1}`}
            </Button>
          </div>
        )}
      </section>

      <section className={card} aria-label="Last 7 days">
        <h2 className="type-heading">Last 7 days</h2>
        <AlignerWeekChart treatment={treatment} breaks={breaks} now={now} />
      </section>

      <section className={card} aria-label="Trays">
        <AlignerTrayCount
          treatment={treatment}
          onChange={
            isReadOnly
              ? undefined
              : (by) =>
                  run(
                    (app) => app.changeTotalTrays(by),
                    undefined,
                    alignerChanges.changeTotalTrays(by),
                  )
          }
        />
      </section>
    </div>
  )
}
