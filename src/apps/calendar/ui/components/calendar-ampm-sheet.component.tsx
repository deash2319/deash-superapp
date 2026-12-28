'use client'

import { useState } from 'react'
import { typedHour } from '../../domain/calendar-label.entity'
import type { QuickAdd } from '../../domain/calendar-quick-add.entity'
import { DAY_PERIODS, type DayPeriod } from '../../domain/calendar.constants'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { cn } from '@/lib/utils'

type PeriodChoiceProps = {
  label: string
  value: DayPeriod
  colour: string | undefined
  onChange: (period: DayPeriod) => void
}

const PeriodChoice = ({ label, value, colour, onChange }: PeriodChoiceProps) => (
  <div role="radiogroup" aria-label={label}>
    <p className="mb-1.5 text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
    <div className="flex gap-1.5">
      {DAY_PERIODS.map((period) => (
        <button
          key={period}
          type="button"
          role="radio"
          aria-checked={value === period}
          onClick={() => onChange(period)}
          className={cn(
            'h-11 flex-1 rounded-md border text-sm font-medium uppercase',
            value === period
              ? 'border-transparent bg-primary text-primary-foreground'
              : 'bg-card text-muted-foreground',
          )}
          style={
            value === period && colour
              ? { background: colour, color: 'var(--calendar-on-badge)' }
              : undefined
          }
        >
          {period}
        </button>
      ))}
    </div>
  </div>
)

type CalendarAmPmSheetProps = {
  /** A parsed line whose hour was typed without am or pm. */
  pending: QuickAdd & { timeGuess: NonNullable<QuickAdd['timeGuess']> }
  colour: string | undefined
  onConfirm: (first: DayPeriod, second: DayPeriod | null) => void
  onCancel: () => void
}

/** "Just to confirm": asks am or pm before adding, starting from the parser's guess. */
export const CalendarAmPmSheet = ({
  pending,
  colour,
  onConfirm,
  onCancel,
}: CalendarAmPmSheetProps) => {
  const guess = pending.timeGuess
  const [first, setFirst] = useState<DayPeriod>(guess.guessedPeriod1)
  const [second, setSecond] = useState<DayPeriod>(
    guess.kind === 'range' ? guess.guessedPeriod2 : 'am',
  )
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onCancel()}
      title="Just to confirm"
      description={pending.title}
    >
      <PeriodChoice
        label={`${guess.kind === 'range' ? 'Start time' : 'Time'}: ${typedHour(guess.rawHour1, guess.min1)}`}
        value={first}
        colour={colour}
        onChange={setFirst}
      />
      {guess.kind === 'range' && (
        <PeriodChoice
          label={`End time: ${typedHour(guess.rawHour2, guess.min2)}`}
          value={second}
          colour={colour}
          onChange={setSecond}
        />
      )}
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          className="flex-1"
          onClick={() => onConfirm(first, guess.kind === 'range' ? second : null)}
        >
          Add
        </Button>
      </div>
    </Sheet>
  )
}
