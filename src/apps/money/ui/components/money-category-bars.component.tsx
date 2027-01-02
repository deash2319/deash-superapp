import { formatMoney } from '../../domain/money-amount.entity'
import type { CategoryBar } from '../../domain/money-summary.entity'

type MoneyCategoryBarsProps = { bars: readonly CategoryBar[]; label: string }

const widthOf = (bar: CategoryBar, largest: number) => {
  const scale = bar.budgetCents ?? largest
  if (scale <= 0 || bar.spentCents <= 0) return 0
  return Math.min(100, Math.round((bar.spentCents / scale) * 100))
}

type CategoryTotalProps = { bar: CategoryBar; largest?: number; isExact?: boolean }

/**
 * What was spent in a category, and how much of its budget that is; red past it. Without a budget
 * the bar fills against the largest category, and is left out when that isn't given.
 */
export const CategoryTotal = ({ bar, largest, isExact = false }: CategoryTotalProps) => {
  const isOver = bar.budgetCents !== null && bar.spentCents > bar.budgetCents
  return (
    <span className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate font-medium">{bar.name}</span>{' '}
        <span className={isOver ? 'font-semibold text-(--money-over)' : 'font-semibold'}>
          {formatMoney(bar.spentCents, { exact: isExact })}
          {bar.budgetCents !== null && (
            <span className="font-normal text-muted-foreground">
              {' '}
              of {formatMoney(bar.budgetCents)}
            </span>
          )}
        </span>
      </span>
      {(bar.budgetCents !== null || largest !== undefined) && (
        <span className="block h-2 overflow-hidden rounded-full bg-(--money-track)">
          <span
            className={
              isOver
                ? 'block h-full rounded-full bg-(--money-over)'
                : 'block h-full rounded-full bg-(--money-bar)'
            }
            style={{ width: `${widthOf(bar, largest ?? 0)}%` }}
          />
        </span>
      )}
    </span>
  )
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
      {bars.map((bar) => (
        <li key={bar.id}>
          <CategoryTotal bar={bar} largest={largest} />
        </li>
      ))}
    </ul>
  )
}
