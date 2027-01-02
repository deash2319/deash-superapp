import { FoodPlate, foodReach } from '@/lib/food/food-plate'
import { cn } from '@/lib/utils'
import { fromDateKey, type DateKey } from '../../domain/macros-day.entity'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import { MEALS, type Meal } from '../../domain/macros.constants'
import { placeMeals, plateRadius, type TrailDay } from '../../domain/macros-trail.entity'

export const ROW_HEIGHT = 76
/** The trail's own column, and the narrowest the meals get. */
export const TRAIL_WIDTH = 104
export const TRAIL_COLUMNS = 'grid grid-cols-[4.5rem_6.5rem_minmax(0,1fr)_7rem] px-5'

const WEEKDAY = new Intl.DateTimeFormat('en-SG', { weekday: 'short' })

export const againstTarget = (net: number) =>
  Math.round(net) === 0
    ? 'on target'
    : `${Math.abs(Math.round(net)).toLocaleString('en-SG')} ${net > 0 ? 'over' : 'under'}`

type MacrosTrailRowProps = {
  day: TrailDay
  today: DateKey
  isOpen: boolean
  /** Width of the meals column in pixels. */
  mealsWidth: number
  /** Calories burnt by exercise that day. */
  burnt: number
  /** Meals marked skipped. */
  skipped: readonly Meal[]
  isLeftOut: boolean
  /** The lowest and highest running total on the page. */
  range: readonly [low: number, high: number]
  isFirstOfWeek: boolean
  matches: (entry: FoodEntry) => boolean
  onOpen: () => void
}

/** A day: the week's running total passing through, a column for each meal, and its numbers. */
export const MacrosTrailRow = ({
  day,
  today,
  isOpen,
  mealsWidth,
  burnt,
  skipped,
  isLeftOut,
  range: [low, high],
  isFirstOfWeek,
  matches,
  onOpen,
}: MacrosTrailRowProps) => {
  const { dateKey, entries, calories, proteinG, from, to, isCounted } = day
  const isToday = dateKey === today
  const x = (total: number) => 10 + ((total - low) / Math.max(1, high - low)) * (TRAIL_WIDTH - 24)
  const middle = ROW_HEIGHT / 2
  // Days run upwards, so a day's total goes in at the bottom and comes out at the top.
  const track = isFirstOfWeek
    ? `M${x(from)} ${ROW_HEIGHT}C${x(from)} ${middle + 18} ${x(to)} ${middle + 18} ${x(to)} ${middle}V0`
    : `M${x(from)} ${ROW_HEIGHT}C${x(from)} ${middle + 16} ${x(to)} ${middle + 18} ${x(to)} ${middle}V0`
  const foods = placeMeals(
    entries.map((entry) => ({
      entry,
      meal: entry.meal,
      r: plateRadius(entry.nutrition.calories),
      reach: foodReach(entry.parts ?? null),
    })),
    mealsWidth,
  )
  return (
    <button
      type="button"
      aria-pressed={isOpen}
      onClick={onOpen}
      className={cn(
        TRAIL_COLUMNS,
        'relative w-full items-center text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
        isOpen && 'bg-accent',
      )}
      style={{ height: ROW_HEIGHT }}
    >
      <span>
        <b className="block text-2xl leading-none font-normal tabular-nums">
          {Number(dateKey.slice(8))}
        </b>
        <span className="text-[13px] text-muted-foreground">
          {isToday ? 'Today' : WEEKDAY.format(fromDateKey(dateKey))}
        </span>
      </span>
      <svg aria-hidden width={TRAIL_WIDTH} height={ROW_HEIGHT} className="block">
        <line
          x1={x(0)}
          x2={x(0)}
          y2={ROW_HEIGHT}
          stroke="var(--foreground)"
          strokeOpacity={0.6}
          strokeWidth={1.4}
          strokeDasharray="2 5"
        />
        {!isToday && (
          <>
            <path
              d={track}
              fill="none"
              stroke="var(--app-bar)"
              strokeWidth={3}
              strokeDasharray={isCounted ? undefined : '3 6'}
            />
            <circle
              cx={x(to)}
              cy={middle}
              r={5}
              fill={isCounted ? 'var(--app-bar)' : 'var(--popover)'}
              stroke={isCounted ? 'var(--popover)' : 'var(--app-bar)'}
              strokeWidth={2}
            />
          </>
        )}
      </svg>
      <svg aria-hidden width={mealsWidth} height={ROW_HEIGHT} className="block text-[13px]">
        {MEALS.map((meal, index) => (
          <line
            key={meal}
            x1={(index / MEALS.length) * mealsWidth + 0.5}
            x2={(index / MEALS.length) * mealsWidth + 0.5}
            y2={ROW_HEIGHT}
            stroke="var(--border)"
          />
        ))}
        {MEALS.map(
          (meal, index) =>
            skipped.includes(meal) &&
            !entries.some((entry) => entry.meal === meal) && (
              <text
                key={meal}
                x={((index + 0.5) / MEALS.length) * mealsWidth}
                y={middle + 4}
                textAnchor="middle"
                fill="var(--muted-foreground)"
              >
                Skipped
              </text>
            ),
        )}
        {foods.map(({ entry, x: at, r }) => (
          <g key={entry.id} opacity={matches(entry) ? 1 : 0.16}>
            <title>{entry.name}</title>
            <FoodPlate parts={entry.parts ?? null} x={at} y={burnt > 0 ? 28 : middle} r={r} />
          </g>
        ))}
        {burnt > 0 && (
          // Beside the day's numbers, which it changes.
          <>
            <rect
              x={mealsWidth - 82}
              y={53}
              width={82}
              height={19}
              rx={6}
              fill="var(--secondary)"
            />
            <text x={mealsWidth - 41} y={67} textAnchor="middle" fill="var(--secondary-foreground)">
              {burnt.toLocaleString('en-SG')} burnt
            </text>
          </>
        )}
      </svg>
      <span className="text-right text-[13px] leading-snug text-muted-foreground">
        {entries.length > 0 || isCounted ? (
          <>
            <b className="block text-lg leading-tight font-medium text-foreground tabular-nums">
              {Math.round(calories).toLocaleString('en-SG')}
              <span className="sr-only"> kcal, </span>
            </b>
            {Math.round(proteinG)} g protein
            <br />
            {isToday
              ? 'so far'
              : isCounted
                ? againstTarget(to - from)
                : isLeftOut
                  ? 'left out'
                  : 'not counted'}
          </>
        ) : isLeftOut ? (
          'Left out'
        ) : skipped.length > 0 ? (
          'Skipped'
        ) : (
          'Nothing logged'
        )}
      </span>
    </button>
  )
}
