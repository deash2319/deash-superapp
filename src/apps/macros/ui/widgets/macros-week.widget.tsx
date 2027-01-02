import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import { HubWeekBars } from '@/lib/hub-widgets/hub-week-bars'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { summarizeWeek } from '../../domain/macros-summary.entity'
import { loadBothLogs, type MacrosLog } from '../../server/macros-logs.queries'

/** Calories eaten on each of the last seven days; null on a day with nothing logged. */
const eatenByDay = (log: MacrosLog | undefined, today: string) =>
  log
    ? summarizeWeek(log.entries, today, log.targets, log.marks).days.map(({ totals, logged }) =>
        logged ? totals.calories : null,
      )
    : []

const MacrosWeekBody = async () => {
  const { today } = await getWidgetDay()
  const { own, other } = await loadBothLogs(today)
  const theirs = eatenByDay(other?.log, today)
  const mine = eatenByDay(own, today)
  const days = summarizeWeek(own.entries, today, own.targets, own.marks).days.map(
    ({ dateKey }, index) => ({
      day: dateKey,
      own: mine[index] ?? null,
      other: theirs[index] ?? null,
    }),
  )
  return (
    <HubWeekBars
      title="Calories, last 7 days"
      appSlug="macros"
      days={days}
      otherName={other?.name ?? null}
      emptyWords="nothing logged"
    />
  )
}

export const macrosWeekWidget: HubWidget = {
  id: 'macros.week',
  name: 'Calories, last 7 days',
  description: 'What you ate each day, with the other person’s on a switch.',
  group: 'graphs',
  sizes: ['medium', 'wide'],
  Body: MacrosWeekBody,
}
