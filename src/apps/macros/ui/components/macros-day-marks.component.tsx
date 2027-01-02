'use client'

import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { MEAL_LABELS } from '../../domain/macros.constants'
import type { DateKey } from '../../domain/macros-day.entity'
import {
  answerOn,
  skippedOn,
  type DayMarkInput,
  type MainMeal,
} from '../../domain/macros-day-mark.entity'
import { useMacrosStore } from '../hooks/use-macros-store.hook'

/** Saves one mark at a time, then tells whoever else shows the day. */
const useMarkDay = (onChanged?: () => void) => {
  const { run } = useMacrosStore()
  const { isBusy, once } = useOneAtATime()
  const mark = (input: DayMarkInput) =>
    void once(async () => {
      if (await run((app) => app.markDay(input))) onChanged?.()
    })
  return { isBusy, mark }
}

type MacrosMealGapProps = {
  day: DateKey
  meal: MainMeal
  /** After it was marked, or the mark was taken back. */
  onChanged?: () => void
}

/**
 * A main meal with no food: marks it skipped, with Undo, so a small day isn't taken for one half
 * logged. It adds no food.
 */
export const MacrosMealGap = ({ day, meal, onChanged }: MacrosMealGapProps) => {
  const { data } = useMacrosStore()
  const { isBusy, mark } = useMarkDay(onChanged)
  const isSkipped = skippedOn(data.marks, day).includes(meal)
  const words = MEAL_LABELS[meal].toLowerCase()
  return (
    <section
      aria-label={MEAL_LABELS[meal]}
      className="flex min-h-9 items-center justify-between gap-3"
    >
      <h3 className="text-sm font-semibold">{MEAL_LABELS[meal]}</h3>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {isSkipped && <p>Skipped</p>}
        <Button
          variant="secondary"
          className="h-9 px-3.5 text-sm"
          disabled={isBusy}
          aria-label={isSkipped ? `Undo: ${words} skipped` : `Mark skipped: ${words}`}
          onClick={() => mark({ day, meal, said: isSkipped ? null : 'skipped' })}
        >
          {isSkipped ? 'Undo' : 'Mark skipped'}
        </Button>
      </div>
    </section>
  )
}

/** Leaves a finished day out of averages and out of Health's totals, with Undo. */
export const MacrosLeaveDayOut = ({ day }: { day: DateKey }) => {
  const { data } = useMacrosStore()
  const { isBusy, mark } = useMarkDay()
  if (answerOn(data.marks, day) !== 'out') {
    return (
      <Button
        variant="secondary"
        className="self-center"
        disabled={isBusy}
        onClick={() => mark({ day, meal: null, said: 'out' })}
      >
        Leave this day out
      </Button>
    )
  }
  return (
    <Card role="status" className="flex items-center justify-between gap-3 px-4 py-2.5">
      <p>You left this day out.</p>
      <Button
        variant="secondary"
        disabled={isBusy}
        onClick={() => mark({ day, meal: null, said: null })}
      >
        Undo
      </Button>
    </Card>
  )
}
