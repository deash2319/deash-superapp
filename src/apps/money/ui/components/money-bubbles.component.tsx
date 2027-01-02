import { TagIcon } from 'lucide-react'
import { formatMoney } from '../../domain/money-amount.entity'
import { packBubbles } from '../../domain/money-bubbles.entity'
import type { MoneyCategory } from '../../domain/money-category.entity'
import { UNSORTED_NAME } from '../../domain/money.constants'
import { cn } from '@/lib/utils'

/** What the narrowest phone, 320 px, has room for between the page's edges. */
const WIDTH = 272
/** The width of one letter of an amount, to tell whether it fits in its bubble. */
const LETTER_WIDTH = 7.5
/** A bubble this big has room for an amount under its icon. */
const RADIUS_FOR_AMOUNT = 28

type MoneyBubblesProps = {
  /** What was spent in each category, biggest first; null for what needs sorting. */
  spent: readonly { category: MoneyCategory | null; cents: number }[]
}

/** One bubble for each category that something was spent in, sized by how much. */
export const MoneyBubbles = ({ spent }: MoneyBubblesProps) => {
  const { bubbles, height } = packBubbles(
    spent.map(({ cents }) => cents),
    WIDTH,
  )
  return (
    <ul
      aria-label="Spent in each category"
      className="relative mx-auto"
      style={{ width: WIDTH, height }}
    >
      {spent.map(({ category, cents }, index) => {
        const { x, y, radius } = bubbles[index] ?? { x: 0, y: 0, radius: 0 }
        const amount = formatMoney(cents)
        const hasRoom =
          radius >= RADIUS_FOR_AMOUNT && amount.length * LETTER_WIDTH <= radius * 2 * 0.85
        return (
          <li
            key={category?.id ?? UNSORTED_NAME}
            className={cn(
              'absolute flex flex-col items-center justify-center rounded-full border bg-card text-card-foreground',
              !category && 'border-dashed border-input',
            )}
            style={{
              left: x - radius,
              top: y - radius,
              width: radius * 2,
              height: radius * 2,
            }}
          >
            {/* An emoji is taller than its line, so the amount keeps some distance from it. */}
            <span
              aria-hidden
              className="leading-none"
              style={{ fontSize: radius * 0.65, marginBottom: hasRoom ? radius * 0.12 : 0 }}
            >
              {category ? (
                (category.icon ?? category.name.charAt(0).toUpperCase())
              ) : (
                <TagIcon className="size-[1em]" />
              )}
            </span>
            <span className="sr-only">{category?.name ?? UNSORTED_NAME} </span>
            <span className={hasRoom ? 'text-xs font-semibold whitespace-nowrap' : 'sr-only'}>
              {amount}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
