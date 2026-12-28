'use client'

import { PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { FOCUS_MINUTES, focusClock, typedMinutes } from './hub-focus'
import { useHubFocus } from './use-hub-focus.hook'

const START_WORDS = { idle: 'Start', paused: 'Carry on', done: 'Start again' } as const

/** A countdown to work by. The minutes are typed in, and remembered in this browser only. */
export const HubFocusTimer = () => {
  const { phase, minutes, leftMs, start, pause, reset, setMinutes } = useHubFocus()
  // What is in the box while it is being typed in, which may be nothing for a moment.
  const [typed, setTyped] = useState<string | null>(null)
  const minutesId = useId()

  return (
    <HubWidgetCard title="Focus timer">
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p role="timer" className="text-4xl leading-tight font-bold tabular-nums">
          {focusClock(phase === 'done' ? 0 : leftMs)}
        </p>
        {phase === 'idle' ? (
          <span className="flex items-center gap-2 text-sm text-(--hub-muted)">
            <Input
              id={minutesId}
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              value={typed ?? String(minutes)}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '')
                const next = typedMinutes(digits)
                setTyped(digits)
                if (next !== null) setMinutes(next)
              }}
              onBlur={() => setTyped(null)}
              className="w-16 px-2 text-center tabular-nums"
            />
            <label htmlFor={minutesId}>
              min<span className="sr-only">utes, up to {FOCUS_MINUTES.max}</span>
            </label>
          </span>
        ) : (
          <span role="status" className="text-sm text-(--hub-muted)">
            {phase === 'done' ? "Time's up" : phase === 'paused' ? 'Paused' : `of ${minutes} min`}
          </span>
        )}
      </div>
      <div className="mt-auto flex gap-2 pt-3">
        {phase === 'running' ? (
          <Button variant="secondary" className="flex-1 px-3" onClick={pause}>
            <PauseIcon aria-hidden />
            Pause
          </Button>
        ) : (
          <Button className="flex-1 px-3 whitespace-nowrap" onClick={start}>
            <PlayIcon aria-hidden />
            {START_WORDS[phase]}
          </Button>
        )}
        {phase !== 'idle' && (
          <Button variant="secondary" size="icon" aria-label="Reset the timer" onClick={reset}>
            <RotateCcwIcon aria-hidden />
          </Button>
        )}
      </div>
    </HubWidgetCard>
  )
}
