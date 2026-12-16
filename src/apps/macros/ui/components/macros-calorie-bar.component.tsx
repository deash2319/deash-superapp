import { calorieBar } from '../../domain/macros-burn.entity'

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')
const percent = (share: number) => `${Math.max(0, Math.min(1, share)) * 100}%`

type CalorieBarProps = { eaten: number; burned: number; target: number }

/**
 * The day's calories as one bar: all of it is what was eaten, its top part (striped) what
 * exercise burnt, and the coloured part below the difference. Keeping the coloured part under
 * the dashed target line means the target was hit (Deon's design, Dec 2026).
 */
export const MacrosCalorieBar = ({ eaten, burned, target }: CalorieBarProps) => {
  const bar = calorieBar(eaten, burned, target)
  return (
    <section
      aria-label="Calories"
      className="flex flex-col gap-2 rounded-lg bg-card p-4 text-card-foreground"
    >
      <div
        role="meter"
        aria-label="Calories after exercise"
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(bar.net)}
        aria-valuetext={`${kcal(bar.net)} of ${kcal(target)} kcal after exercise`}
        className="relative h-4 overflow-hidden rounded-full"
        style={{ background: 'var(--macros-protein-track)' }}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-l-full transition-[width] duration-(--motion-fast)"
          style={{
            width: percent(bar.netWidth),
            background: bar.isOnTarget ? 'var(--primary)' : 'var(--macros-over)',
          }}
        />
        {bar.burnedWidth > 0 && (
          <div
            data-testid="burned"
            className="absolute inset-y-0 transition-[width,left] duration-(--motion-fast)"
            style={{
              left: percent(bar.netWidth),
              width: percent(bar.burnedWidth),
              // Stripes of the eaten colour: eaten, but paid back by exercise.
              background:
                'repeating-linear-gradient(135deg, var(--primary) 0 3px, transparent 3px 7px)',
              opacity: 0.55,
            }}
          />
        )}
        <div
          aria-hidden
          className="absolute inset-y-0 border-l-2 border-dashed border-foreground/70"
          style={{ left: percent(bar.targetAt) }}
        />
      </div>
      <p className="type-caption tabular-nums">
        {burned > 0
          ? `${kcal(eaten)} eaten · ${kcal(burned)} burnt at the gym · ${kcal(bar.net)} of ${kcal(target)}`
          : `${kcal(eaten)} of ${kcal(target)} kcal`}
      </p>
    </section>
  )
}
