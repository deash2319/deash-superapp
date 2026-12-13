'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { monthLabel, shiftMonth } from '../../domain/money-month.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'

/** Steps back through past months; never past the current one. */
export const MoneyMonthSwitcher = () => {
  const { month, thisMonth, today, setMonth } = useMoneyStore()
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous month"
        onClick={() => setMonth(shiftMonth(month, -1))}
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <span className="min-w-24 text-center text-sm font-medium" aria-live="polite">
        {monthLabel(month, today)}
      </span>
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
