'use client'

import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'
import { dayWithWeekday, type DayKey } from '../../domain/health-day.entity'
import { loggedOn, statusOf } from '../../domain/health-log.entity'
import { amount } from '../../domain/health-words.entity'
import { useHealthStore } from '../hooks/use-health-store.hook'

type HealthDayQuestionProps = {
  day: DayKey
  /** In a narrow panel that already names the day and has its own way to add food. */
  isInPanel?: boolean
}

/** Asks about a finished day with little or no food, since the total leaves it out. */
export const HealthDayQuestion = ({ day, isInPanel = false }: HealthDayQuestionProps) => {
  const { own, answer, addFood } = useHealthStore()
  const status = statusOf(own, day)
  if (status === 'left-out') {
    return (
      <Card role="status" className="flex flex-wrap items-center gap-2.5 px-3.5 py-2.5">
        <p className="mr-auto">You left this day out.</p>
        <Button
          variant="secondary"
          className="h-9 px-3.5 text-sm"
          onClick={() => answer(day, null)}
        >
          Undo
        </Button>
      </Card>
    )
  }
  if (status !== 'empty' && status !== 'low') return null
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
        <strong className="font-semibold">
          {isEmpty
            ? `Nothing is logged for ${dayWithWeekday(day)}.`
            : `${dayWithWeekday(day)} has only ${amount(loggedOn(own, day).kcal)} kcal.`}
        </strong>{' '}
        {isEmpty ? 'It isn’t counted.' : 'It isn’t counted yet. Was that everything?'}
      </p>
      {!isInPanel && (
        <Button className="h-9 px-3.5 text-sm" onClick={() => addFood(day)}>
          Add food
        </Button>
      )}
      {!isEmpty && (
        <Button
          variant="secondary"
          className="h-9 px-3.5 text-sm"
          onClick={() => answer(day, 'all')}
        >
          Yes, count it
        </Button>
      )}
      <Button variant="secondary" className="h-9 px-3.5 text-sm" onClick={() => answer(day, 'out')}>
        Leave it out
      </Button>
    </Card>
  )
}
