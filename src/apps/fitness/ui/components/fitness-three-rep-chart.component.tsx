type Point = { workoutId: string; startedAt: Date; weightKg: number }

type ThreeRepChartProps = { name: string; points: readonly Point[] }

/** The estimated 3-rep max across recent workouts, as bars, so progress shows at a glance. */
export const ThreeRepChart = ({ name, points }: ThreeRepChartProps) => {
  if (points.length === 0) {
    return <p className="type-caption">No sets of {name.toLowerCase()} yet.</p>
  }
  const weights = points.map((point) => point.weightKg)
  const max = Math.max(...weights)
  const min = Math.min(...weights)
  const floor = Math.max(0, min - (max - min || max) * 0.5)
  const first = weights[0] ?? 0
  const last = weights.at(-1) ?? 0
  const change = Math.round((last - first) * 100) / 100
  const summary =
    points.length === 1
      ? `${name} for 3 reps: about ${last} kg so far.`
      : `${name} for 3 reps: about ${first} kg to ${last} kg over ${points.length} workouts${change > 0 ? `, up ${change} kg` : ''}.`
  return (
    <figure className="flex flex-col gap-2">
      <div aria-hidden className="flex h-28 items-end gap-2">
        {points.map((point, index) => (
          <div key={point.workoutId} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-xs tabular-nums text-muted-foreground">{point.weightKg}</span>
            <div
              className={
                index === points.length - 1
                  ? 'w-full rounded-t-md bg-primary'
                  : 'w-full rounded-t-md bg-(--fitness-chart)'
              }
              style={{
                height: `${Math.max(8, ((point.weightKg - floor) / (max - floor || 1)) * 80)}px`,
              }}
            />
          </div>
        ))}
      </div>
      <figcaption className="type-caption">{summary}</figcaption>
    </figure>
  )
}
