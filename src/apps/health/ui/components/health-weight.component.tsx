import { Card } from '@/lib/ui/card'
import { daysBetween, shortDay, type DayKey } from '../../domain/health-day.entity'
import { lineThrough, type Point } from './health-chart-paths'

const WIDTH = 264
const HEIGHT = 104

type HealthWeightProps = {
  weights: readonly { day: DayKey; kg: number }[]
  /** The dates shown. */
  days: readonly DayKey[]
}

/** Body weight over the chosen dates. */
export const HealthWeight = ({ weights, days }: HealthWeightProps) => {
  const from = days[0] ?? ''
  const to = days.at(-1) ?? ''
  const shown = weights.filter(({ day }) => day >= from && day <= to)
  const first = shown[0]
  const last = shown.at(-1)
  const isEnough = first && last && first.day !== last.day
  const change = isEnough ? last.kg - first.kg : 0
  const all = shown.map(({ kg }) => kg)
  const low = Math.min(...all) - 0.15
  const high = Math.max(...all) + 0.15
  const points = isEnough
    ? shown.map(({ day, kg }): Point => [
        4 + (daysBetween(first.day, day) / daysBetween(first.day, last.day)) * (WIDTH - 16),
        8 + ((high - kg) / (high - low)) * (HEIGHT - 30),
      ])
    : []
  const end = points.at(-1)
  return (
    <Card as="section" aria-label="Weight" className="flex flex-col gap-1 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Weight</h2>
        {isEnough && (
          <p className="text-[13px] text-muted-foreground">
            {last.kg.toFixed(1)} kg
            {Math.abs(change) >= 0.05 &&
              `, ${change < 0 ? 'down' : 'up'} ${Math.abs(change).toFixed(1)}`}
          </p>
        )}
      </div>
      {isEnough && end ? (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`From ${first.kg.toFixed(1)} to ${last.kg.toFixed(1)} kg`}
          fontSize={13}
        >
          <path
            d={lineThrough(points)}
            fill="none"
            stroke="var(--foreground)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx={end[0]} cy={end[1]} r={4.5} fill="var(--foreground)" />
          <text x={2} y={HEIGHT - 2} fill="var(--muted-foreground)">
            {shortDay(first.day)}
          </text>
          <text x={WIDTH - 2} y={HEIGHT - 2} textAnchor="end" fill="var(--muted-foreground)">
            {shortDay(last.day)}
          </text>
        </svg>
      ) : (
        <p className="text-[13px] text-muted-foreground">
          Shows once you have two weigh-ins in these dates. Add them in Fitness, under Me.
        </p>
      )}
    </Card>
  )
}
