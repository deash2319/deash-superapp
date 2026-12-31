import { Card } from '@/lib/ui/card'
import { addDays, daysFrom, WEEKDAYS, weekdayOf } from '../../domain/health-day.entity'
import { netOf, usualWeek, type Ledger } from '../../domain/health-log.entity'
import { against } from '../../domain/health-words.entity'

const WIDTH = 330
const BAR = 14

/** The last seven days, each beside what that weekday is over the person's whole history. */
export const HealthUsualWeek = ({ ledger, height = 118 }: { ledger: Ledger; height?: number }) => {
  const lifetime = usualWeek(ledger)
  const days = daysFrom(addDays(ledger.today, -6), ledger.today).map((day) => ({
    day,
    net: netOf(ledger, day),
    usual: lifetime?.[weekdayOf(day)] ?? null,
  }))
  const values = days.flatMap(({ net, usual }) => [net ?? 0, usual ?? 0])
  const high = Math.max(120, ...values)
  const low = Math.min(-300, ...values)
  const scale = (height - 22) / (high - low)
  const zero = high * scale + 1
  const column = WIDTH / 7
  const bar = (x: number, value: number, color: string) => (
    <rect
      x={x}
      y={value > 0 ? zero - value * scale : zero}
      width={BAR}
      height={Math.max(2, Math.abs(value) * scale)}
      rx={3}
      fill={color}
    />
  )
  return (
    <Card as="section" aria-label="A usual week" className="flex flex-col gap-2 px-4.5 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-semibold">A usual week</h2>
        <p className="flex gap-3 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[3px] bg-(--health-before)" />
            Lifetime
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[3px] bg-(--health-me)" />
            Last 7 days
          </span>
        </p>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label="Over or under target, day by day"
      >
        {days.map(({ day, net, usual }, index) => {
          const x = index * column + column / 2
          return (
            <g key={day}>
              <title>
                {[
                  WEEKDAYS[weekdayOf(day)],
                  net === null ? 'not counted' : against(net),
                  usual === null ? '' : `usually ${against(usual)}`,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </title>
              {usual !== null && bar(x - BAR - 2, usual, 'var(--health-before)')}
              {net !== null ? (
                bar(x + 2, net, 'var(--health-me)')
              ) : (
                <rect
                  x={x + 2}
                  y={zero}
                  width={BAR}
                  height={22}
                  rx={3}
                  fill="none"
                  stroke="var(--health-me)"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
              )}
              <text
                x={x}
                y={height - 2}
                textAnchor="middle"
                fontSize={13}
                fill="var(--muted-foreground)"
              >
                {index === 6 ? 'Today' : WEEKDAYS[weekdayOf(day)]}
              </text>
            </g>
          )
        })}
        <line x2={WIDTH} y1={zero} y2={zero} stroke="var(--foreground)" strokeOpacity={0.6} />
      </svg>
      {lifetime === null && (
        <p className="text-[13px] text-muted-foreground">Lifetime appears after 4 full weeks.</p>
      )}
    </Card>
  )
}
