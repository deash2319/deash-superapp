'use client'

import { alignerChanges } from '../../server/aligner.container'
import { formatDay } from '../../domain/aligner-day.entity'
import { trayInfo, treatmentProgress, weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { useRef, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { AlignerTitle } from '../components/aligner-title.component'
import { AlignerStartTraySheet } from '../components/aligner-start-tray-sheet.component'
import { AlignerTrayList } from '../components/aligner-tray-list.component'
import { AlignerWearCard, type WearFocus } from '../components/aligner-wear-card.component'
import { freshNow, useAlignerNow } from '../hooks/use-aligner-now.hook'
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
  const { isBusy, once } = useOneAtATime()
  // A tray picked in Your trays opens its week or month in the wear card; the count gives the
  // card a fresh key so picking the same tray twice still reopens it.
  const [focus, setFocus] = useState<{ focus: WearFocus; count: number } | null>(null)
  const wearRef = useRef<HTMLDivElement>(null)
  const viewTray = (next: WearFocus) => {
    setFocus((current) => ({ focus: next, count: (current?.count ?? 0) + 1 }))
    wearRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }
  const input = { treatment, breaks, trayChanges, now }

  const startTray = () => {
    const next = treatment.currentTray + 1
    const startedAt = freshNow()
    setIsStarting(false)
    void once(() =>
      run(
        (app) => app.startNextTray(startedAt),
        `Tray ${next} started`,
        alignerChanges.startNextTray(startedAt),
      ),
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
              disabled={isBusy}
              onClick={() =>
                void once(() =>
                  run((app) => app.keepTrayLonger(), undefined, alignerChanges.keepTrayLonger()),
                )
              }
            >
              Keep 1 more week
            </Button>
            <Button
              className="flex-1"
              disabled={isLastTray || isBusy}
              onClick={() => setIsStarting(true)}
            >
              {isLastTray ? 'Last tray' : `Start tray ${treatment.currentTray + 1}`}
            </Button>
          </div>
        )}
      </section>

      <div ref={wearRef} className="scroll-mt-4">
        <AlignerWearCard key={focus?.count ?? 0} input={input} focus={focus?.focus} />
      </div>

      <AlignerTrayList
        input={input}
        onView={viewTray}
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
