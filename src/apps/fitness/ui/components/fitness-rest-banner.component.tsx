'use client'

import { Button } from '@/lib/ui/button'
import { REST_PRESETS } from '../../domain/fitness-rest-alert.entity'
import { formatDuration } from '../../domain/fitness-workout.entity'
import type { RestTimer } from '../hooks/use-fitness-rest-timer.hook'

type RestBannerProps = {
  timer: RestTimer
  /** What is lifted next, so the banner says what the rest is for. */
  exerciseName?: string
  /** A preset was tapped: the rest becomes that long. */
  onLength: (seconds: number) => void
  onSkip: () => void
}

/**
 * The rest countdown between sets, pinned above the tab bar while it runs, with one-tap lengths
 * (1, 1.5, 2 and 3 minutes). The chosen length is remembered for that exercise.
 */
export const RestBanner = ({ timer, exerciseName, onLength, onSkip }: RestBannerProps) => {
  if (!timer.isRunning) return null
  return (
    <div
      role="timer"
      aria-label="Rest"
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-lg flex-col gap-2 border-t bg-card px-5 py-3"
    >
      <div className="flex items-center gap-3">
        <span className="flex flex-1 flex-col">
          <span className="type-caption">{exerciseName ? `Rest · ${exerciseName}` : 'Rest'}</span>
          <span className="text-2xl font-bold text-(--fitness-accent-text) tabular-nums">
            {formatDuration(timer.remaining)}
          </span>
        </span>
        <Button variant="ghost" onClick={onSkip}>
          Skip
        </Button>
      </div>
      <div role="group" aria-label="Rest length" className="grid grid-cols-4 gap-2">
        {REST_PRESETS.map((seconds) => (
          <Button
            key={seconds}
            variant={timer.length === seconds ? 'primary' : 'secondary'}
            aria-pressed={timer.length === seconds}
            onClick={() => onLength(seconds)}
          >
            {formatDuration(seconds)}
          </Button>
        ))}
      </div>
    </div>
  )
}
