'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'
import { monthLabel, shiftMonth } from '../../domain/money-month.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'

type MoneyMonthSwitcherProps = {
  /** How the month's bills show, like "by day"; the two together are then a heading. */
  viewWords?: string
}

/** Steps back through past months; never past the current one. */
export const MoneyMonthSwitcher = ({ viewWords }: MoneyMonthSwitcherProps) => {
  const { month, thisMonth, today, setMonth } = useMoneyStore()
  return (
    <div className={cn('flex items-center', viewWords ? '-ml-3 min-w-0' : 'gap-1')}>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous month"
        onClick={() => setMonth(shiftMonth(month, -1))}
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      {viewWords ? (
        <h2 className="min-w-16 text-center text-sm" aria-live="polite">
          <span className="block font-semibold">{monthLabel(month, today)}</span>{' '}
          <span className="block text-muted-foreground">{viewWords}</span>
        </h2>
      ) : (
        <span className="min-w-24 text-center text-sm font-medium" aria-live="polite">
          {monthLabel(month, today)}
        </span>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Next month"
        disabled={month >= thisMonth}
        onClick={() => setMonth(shiftMonth(month, 1))}
      >
        <ChevronRightIcon aria-hidden />
      </Button>
    </div>
  )
}
