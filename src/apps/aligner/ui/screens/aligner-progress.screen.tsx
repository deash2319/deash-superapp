'use client'

import { alignerChanges } from '../../server/aligner.container'
import { formatDay } from '../../domain/aligner-day.entity'
import { trayInfo, treatmentProgress, weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { AlignerTitle } from '../components/aligner-title.component'
import { AlignerStartTraySheet } from '../components/aligner-start-tray-sheet.component'
import { AlignerTrayList } from '../components/aligner-tray-list.component'
import { AlignerWearCard } from '../components/aligner-wear-card.component'
import { useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const card = 'flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground'

/** The whole treatment, the tray in use, wear time by month or week, and how each tray went. */
export const AlignerProgressScreen = () => {
  const { treatment, breaks, trayChanges, run, isReadOnly } = useAlignerTreatment()
  const now = useAlignerNow()
  const progress = treatmentProgress(treatment)
  const tray = trayInfo(treatment, now)
  const isLastTray = treatment.currentTray >= treatment.totalTrays

  const [isStarting, setIsStarting] = useState(false)
  const input = { treatment, breaks, trayChanges, now }

  const startTray = () => {
    const next = treatment.currentTray + 1
    setIsStarting(false)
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
            <Button className="flex-1" disabled={isLastTray} onClick={() => setIsStarting(true)}>
              {isLastTray ? 'Last tray' : `Start tray ${treatment.currentTray + 1}`}
            </Button>
          </div>
        )}
      </section>

      <AlignerWearCard input={input} />

      <AlignerTrayList
        input={input}
        onChangeTotal={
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

      {!isReadOnly && (
        <AlignerStartTraySheet
          input={input}
          isOpen={isStarting}
          onClose={() => setIsStarting(false)}
          onStart={startTray}
        />
      )}
    </div>
  )
}
