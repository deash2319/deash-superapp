import { formatMoney } from '../../domain/money-amount.entity'
import type { CategoryBar } from '../../domain/money-summary.entity'

type MoneyCategoryBarsProps = { bars: readonly CategoryBar[]; label: string }

const widthOf = (bar: CategoryBar, largest: number) => {
  const scale = bar.budgetCents ?? largest
  if (scale <= 0 || bar.spentCents <= 0) return 0
  return Math.min(100, Math.round((bar.spentCents / scale) * 100))
}

/**
 * Where the month's money went, biggest first. A category with a budget fills against its
 * budget and turns red past it; the rest fill against the biggest category.
 */
export const MoneyCategoryBars = ({ bars, label }: MoneyCategoryBarsProps) => {
  const largest = Math.max(0, ...bars.map(({ spentCents }) => spentCents))
  if (bars.length === 0) return null
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {bars.map((bar) => {
        const isOver = bar.budgetCents !== null && bar.spentCents > bar.budgetCents
        return (
          <li key={bar.id} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{bar.name}</span>
              <span className={isOver ? 'font-semibold text-(--money-over)' : 'font-semibold'}>
                {formatMoney(bar.spentCents)}
                {bar.budgetCents !== null && (
                  <span className="font-normal text-muted-foreground">
                    {' '}
                    of {formatMoney(bar.budgetCents)}
                  </span>
                )}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-(--money-track)">
              <div
                className={
                  isOver
                    ? 'h-full rounded-full bg-(--money-over)'
                    : 'h-full rounded-full bg-(--money-bar)'
                }
                style={{ width: `${widthOf(bar, largest)}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
