import { BubblesIcon, CalendarDaysIcon, ShapesIcon } from 'lucide-react'
import type { MonthView } from '../../domain/money-month-view.entity'

/** Each view's icon, and the words after the month in the title: "January by day". */
export const VIEWS = {
  day: { Icon: CalendarDaysIcon, words: 'by day' },
  category: { Icon: ShapesIcon, words: 'by category' },
  bubbles: { Icon: BubblesIcon, words: 'in bubbles' },
} as const satisfies Record<MonthView, unknown>

type MoneyViewToggleProps = { value: MonthView; onChange: (view: MonthView) => void }

/** The three ways to see a month of shared bills. */
export const MoneyViewToggle = ({ value, onChange }: MoneyViewToggleProps) => (
  <div role="group" aria-label="Show bills" className="flex shrink-0 rounded-full bg-secondary">
    {(Object.keys(VIEWS) as MonthView[]).map((view) => {
      const { Icon, words } = VIEWS[view]
      return (
        <button
          key={view}
          type="button"
          aria-label={words.replace(/^./, (first) => first.toUpperCase())}
          aria-pressed={view === value}
          onClick={() => onChange(view)}
          className="flex size-11 items-center justify-center rounded-full text-secondary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          <Icon aria-hidden className="size-4.5" />
        </button>
      )
    })}
  </div>
)
