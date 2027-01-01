'use client'

import type { ReactNode } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { cn } from '@/lib/utils'
import { dayWithWeekday, type DayKey } from '../../domain/health-day.entity'
import { loggedOn, statusOf, type DayAnswer } from '../../domain/health-log.entity'
import { amount } from '../../domain/health-words.entity'
import { useHealthStore } from '../hooks/use-health-store.hook'

type HealthDayQuestionProps = {
  day: DayKey
  /** In a narrow panel that already names the day and has its own way to add food. */
  isInPanel?: boolean
}

const Small = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <Button variant="secondary" className="h-9 px-3.5 text-sm" onClick={onClick}>
    {children}
  </Button>
)

/**
 * Asks about a finished day with little or no food, since the total leaves it out. In a panel it
 * also lets any finished day be left out, and an answer be taken back.
 */
export const HealthDayQuestion = ({ day, isInPanel = false }: HealthDayQuestionProps) => {
  const { own, answer, addFood } = useHealthStore()
  const status = statusOf(own, day)
  const say = (said: DayAnswer) => {
    void answer(day, said)
    // Outside a panel the question goes away with its answer, so Undo comes in a message.
    if (isInPanel) return
    toastWithUndo(
      `${said === 'out' ? 'Left out' : 'Counted'} ${dayWithWeekday(day)}`,
      () => void answer(day, null),
    )
  }
  const isAnswered = status === 'left-out' || (status === 'counted' && own.answers[day] === 'all')
  if (isAnswered) {
    return (
      <Card role="status" className="flex flex-wrap items-center gap-2.5 px-3.5 py-2.5">
        <p className="mr-auto">
          {status === 'left-out' ? 'You left this day out.' : 'You said this was everything.'}
        </p>
        <Small onClick={() => void answer(day, null)}>Undo</Small>
      </Card>
    )
  }
  if (status === 'counted' && isInPanel) {
    return (
      <div>
        <Small onClick={() => say('out')}>Leave it out</Small>
      </div>
    )
  }
  if (status !== 'empty' && status !== 'skipped' && status !== 'low') return null
  const title = {
    empty: `Nothing is logged for ${dayWithWeekday(day)}.`,
    skipped: `${dayWithWeekday(day)} has only skipped meals.`,
    low: `${dayWithWeekday(day)} has only ${amount(loggedOn(own, day).kcal)} kcal.`,
  }[status]
  const isEmpty = status === 'empty'
  return (
    <Card
      role="status"
      className={cn(
        'flex flex-wrap items-center gap-2.5 py-2.5',
        isInPanel ? 'px-3.5 text-sm' : 'pr-3 pl-4.5',
      )}
    >
      <p className={isInPanel ? 'w-full' : 'mr-auto'}>
        <strong className="font-semibold">{title}</strong>{' '}
        {isEmpty ? 'It isn’t counted.' : 'It isn’t counted yet. Was that everything?'}
      </p>
      {!isInPanel && (
        <Button className="h-9 px-3.5 text-sm" onClick={() => addFood(day)}>
          Add food
        </Button>
      )}
      {!isEmpty && <Small onClick={() => say('all')}>Yes, count it</Small>}
      <Small onClick={() => say('out')}>Leave it out</Small>
    </Card>
  )
}
