import Link from 'next/link'

const TABS = [
  ['/health/history', 'Macros'],
  ['/health/history/training', 'Fitness'],
] as const

/** Where a day's training is shown, for links from food. */
export const TRAINING_HREF = TABS[1][0]

/** The two histories, beside the title on both pages. */
export const HealthHistoryTabs = ({ current }: { current: 'Macros' | 'Fitness' }) => (
  <nav aria-label="History" className="flex gap-0.5 rounded-[13px] border bg-card p-[3px]">
    {TABS.map(([href, label]) => (
      <Link
        key={href}
        href={href}
        aria-current={label === current ? 'page' : undefined}
        className="flex h-8 items-center rounded-[10px] px-3.5 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
      >
        {label}
      </Link>
    ))}
  </nav>
)
