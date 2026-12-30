import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { WEEKDAYS, weekdayOf, type DayKey } from '../../domain/health-day.entity'
import {
  loggedOn,
  type DayPlan,
  type Ledger,
  type ProjectedDay,
} from '../../domain/health-log.entity'
import { against, amount } from '../../domain/health-words.entity'

const MOST_FOOD = 3500
const LEAST_FOOD = 1200

type HealthWhatIfProps = {
  ledger: Ledger
  days: readonly ProjectedDay[]
  plans: Readonly<Record<DayKey, DayPlan | undefined>>
  /** The running total the week would end on. */
  end: number
  /** The routine's days, next first. */
  upNext: readonly string[]
  workoutKcal: number
  onPlan: (day: DayKey, plan: DayPlan) => void
  onReset: () => void
}

/** Try food and workouts for the days left this week. Nothing here is saved. */
export const HealthWhatIf = ({
  ledger,
  days,
  plans,
  end,
  upNext,
  workoutKcal,
  onPlan,
  onReset,
}: HealthWhatIfProps) => {
  const isTried = days.some(({ day }) => plans[day])
  // The first day ticked gets the routine's next day, the second the one after.
  const ticked = days.filter(({ day }) => plans[day]?.hasWorkout).map(({ day }) => day)
  const nameFor = (day: DayKey) => {
    if (upNext.length === 0) return 'Workout'
    const before = ticked.filter((other) => other < day).length
    return upNext[before % upNext.length] ?? 'Workout'
  }
  const isTight = days.length > 3
  return (
    <Card as="section" aria-label="What if" className="flex flex-col gap-2 px-4.5 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-semibold">What if</h2>
        <p className="text-[13px] text-muted-foreground">Food and workouts for the days left</p>
      </div>
      <div className="grid auto-cols-fr grid-flow-col gap-4">
        {days.map(({ day, food, leastFood }) => {
          const { burnt, workouts } = loggedOn(ledger, day)
          const label = day === ledger.today ? 'Today' : WEEKDAYS[weekdayOf(day)]
          const least = Math.max(LEAST_FOOD, Math.ceil(leastFood / 50) * 50)
          return (
            <div key={day} className="flex min-w-0 flex-col gap-0.5 text-[13px]">
              <label className="flex flex-col">
                <span className="flex flex-wrap items-baseline gap-x-1.5">
                  {label}
                  <b className="text-base font-semibold tabular-nums">{amount(food)}</b>
                </span>
                <input
                  type="range"
                  aria-label={`Food on ${label}, kcal`}
                  min={Math.min(least, food)}
                  max={Math.max(MOST_FOOD, food)}
                  step={20}
                  value={food}
                  onChange={(event) =>
                    onPlan(day, { ...plans[day], food: Number(event.target.value) })
                  }
                  className="h-6 w-full accent-(--health-me)"
                />
              </label>
              {burnt > 0 ? (
                <span className="truncate text-muted-foreground">{workouts[0]} done</span>
              ) : (
                <label className="flex min-h-6 items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={plans[day]?.hasWorkout ?? false}
                    onChange={(event) =>
                      onPlan(day, { ...plans[day], hasWorkout: event.target.checked })
                    }
                    className="size-4 shrink-0 accent-(--health-me)"
                  />
                  <span className="truncate">
                    {nameFor(day)}
                    {!isTight && `, about ${workoutKcal}`}
                  </span>
                </label>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-auto flex min-h-9 items-center justify-between gap-3">
        <span aria-live="polite">
          You’d end the week <strong className="font-semibold">{against(end)}</strong>
        </span>
        {isTried ? (
          <Button variant="ghost" className="h-9 px-3 text-sm" onClick={onReset}>
            Start again
          </Button>
        ) : (
          <span className="text-[13px] text-muted-foreground">Nothing is saved</span>
        )}
      </p>
    </Card>
  )
}
