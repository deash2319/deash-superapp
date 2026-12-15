'use client'

import { Button } from '@/lib/ui/button'
import { formatDuration } from '../../domain/fitness-workout.entity'
import type { RestTimer } from '../hooks/use-fitness-rest-timer.hook'

/** The rest countdown between sets, pinned above the tab bar while it runs. */
export const RestBanner = ({ timer }: { timer: RestTimer }) => {
  if (!timer.isRunning) return null
  return (
    <div
      role="timer"
      aria-label="Rest"
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-lg items-center gap-3 border-t bg-card px-5 py-3"
    >
      <span className="flex flex-1 flex-col">
        <span className="type-caption">Rest</span>
        <span className="text-2xl font-bold text-(--fitness-accent-text) tabular-nums">
          {formatDuration(timer.remaining)}
        </span>
      </span>
      <Button variant="secondary" onClick={() => timer.addTime(30)}>
        +30 s
      </Button>
      <Button variant="ghost" onClick={timer.stop}>
        Skip
      </Button>
    </div>
  )
}
