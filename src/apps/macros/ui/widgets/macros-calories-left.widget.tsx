import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { calorieBar } from '../../domain/macros-burn.entity'
import { summariseToday } from '../../server/macros.assistant'
import { loadBothLogs } from '../../server/macros-logs.queries'

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')

/** What is left today, by Macros' own rule: exercise earns its calories back. */
const CaloriesLeftBody = async () => {
  const { today, timeZone } = await getWidgetDay()
  const { own } = await loadBothLogs(today)
  const { caloriesLeft, burnedKcal, eaten, targets } = summariseToday(own, today, timeZone)
  const left = caloriesLeft + burnedKcal
  const { net } = calorieBar(eaten.calories, burnedKcal, targets.calories)
  const filled = targets.calories > 0 ? Math.min(100, (net / targets.calories) * 100) : 0

  return (
    <HubWidgetCard title={left < 0 ? 'Calories over' : 'Calories left'} href="/macros">
      <p className="mt-auto pt-3 text-[26px] leading-tight font-bold tabular-nums">
        {kcal(Math.abs(left))}
      </p>
      <span data-app="macros" aria-hidden className="mt-2 block">
        <span className="block h-2 overflow-hidden rounded-full bg-(--hub-muted)/20">
          <span
            className="block h-full rounded-full bg-(--app-bar)"
            style={{ width: `${filled}%` }}
          />
        </span>
      </span>
      <p className="mt-2 text-[13px] text-(--hub-muted)">
        {kcal(eaten.calories)} eaten of {kcal(targets.calories)}
        {burnedKcal > 0 && `, ${kcal(burnedKcal)} burnt`}
      </p>
    </HubWidgetCard>
  )
}

export const macrosCaloriesLeftWidget: HubWidget = {
  id: 'macros.calories-left',
  name: 'Calories left',
  description: 'What is left of today’s target in Macros.',
  group: 'numbers',
  sizes: ['small', 'medium'],
  Body: CaloriesLeftBody,
}
