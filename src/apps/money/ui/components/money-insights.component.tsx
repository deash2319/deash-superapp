import { SparklesIcon } from 'lucide-react'
import { Card } from '@/lib/ui/card'
import type { MoneyInsight } from '../../domain/money-insight.entity'

/** The dark "Worth a look" card: a few short tips about this month's own spending. */
export const MoneyInsights = ({ insights }: { insights: readonly MoneyInsight[] }) => {
  if (insights.length === 0) return null
  return (
    <Card
      as="section"
      aria-labelledby="money-insights"
      className="flex flex-col gap-3 bg-(--money-feature) p-4 text-(--money-feature-foreground)"
    >
      <h2 id="money-insights" className="flex items-center gap-2 text-sm font-semibold">
        <SparklesIcon aria-hidden className="size-4 text-(--money-feature-bar)" />
        Worth a look
      </h2>
      <ul className="flex flex-col gap-2 text-sm">
        {insights.map((insight) => (
          <li key={`${insight.kind}-${insight.categoryId ?? ''}`}>{insight.text}</li>
        ))}
      </ul>
    </Card>
  )
}
