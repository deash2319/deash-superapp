'use client'

import { useState } from 'react'
import { typedHour } from '../../domain/calendar-label.entity'
import { confirmTimeGuess, quickAddDraft } from '../../domain/calendar-quick-add.entity'
import { DAY_PERIODS, type DayPeriod } from '../../domain/calendar.constants'
import type { PendingQuickAdd } from '../hooks/use-calendar-quick-add.hook'
import { onBadge } from './calendar-badge-dot.component'
import { CalendarClashHint } from './calendar-clash-hint.component'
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
          style={value === period && colour ? onBadge(colour) : undefined}
        >
          {period}
        </button>
      ))}
    </div>
  </div>
)

type CalendarAmPmQuestionProps = {
  /** A parsed line whose hour was typed without am or pm. */
  pending: PendingQuickAdd
  colour: string | undefined
  onConfirm: (first: DayPeriod, second: DayPeriod | null) => void
  onCancel: () => void
}

/** Asks am or pm before adding, starting from the parser's guess. */
export const CalendarAmPmQuestion = ({
  pending,
  colour,
  onConfirm,
  onCancel,
}: CalendarAmPmQuestionProps) => {
  const guess = pending.timeGuess
  const [first, setFirst] = useState<DayPeriod>(guess.guessedPeriod1)
  const [second, setSecond] = useState<DayPeriod>(
    guess.kind === 'range' ? guess.guessedPeriod2 : 'am',
  )
  const chosenSecond = guess.kind === 'range' ? second : null
  return (
    <>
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
      <CalendarClashHint
        draft={quickAddDraft(confirmTimeGuess(pending, first, chosenSecond))}
        className="text-sm"
      />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button className="flex-1" onClick={() => onConfirm(first, chosenSecond)}>
          Add
        </Button>
      </div>
    </>
  )
}

/** "Just to confirm", in a sheet over the phone's screen. */
export const CalendarAmPmSheet = (props: CalendarAmPmQuestionProps) => (
  <Sheet
    open
    onOpenChange={(open) => !open && props.onCancel()}
    title="Just to confirm"
    description={props.pending.title}
  >
    <CalendarAmPmQuestion {...props} />
  </Sheet>
)
