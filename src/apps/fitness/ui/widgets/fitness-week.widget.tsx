import { weekEnding } from '@/lib/hub-widgets/hub-day-label'
import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import { HubWeekBars } from '@/lib/hub-widgets/hub-week-bars'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import { burntByDay } from '../../domain/fitness-burnt.entity'
import { loadBothWorkouts } from '../../server/fitness-workouts.queries'

const FitnessWeekBody = async () => {
  const { today, timeZone } = await getWidgetDay()
  const { own, other } = await loadBothWorkouts()
  const week = weekEnding(today)
  const dayOf = (instant: Date) => wallClockIn(timeZone, instant).slice(0, 10)
  const mine = burntByDay(own, week, dayOf)
  const theirs = burntByDay(other?.workouts ?? [], week, dayOf)
  return (
    <HubWeekBars
      title="Workouts, last 7 days"
      appSlug="fitness"
      days={week.map((day, index) => ({
        day,
        own: mine[index] ?? null,
        other: theirs[index] ?? null,
      }))}
      otherName={other?.name ?? null}
      emptyWords="no workout"
      zeroWords="no estimate"
    />
  )
}

export const fitnessWeekWidget: HubWidget = {
  id: 'fitness.week',
  name: 'Workouts, last 7 days',
  description: 'Calories burnt in your workouts, with the other person’s on a switch.',
  group: 'graphs',
  sizes: ['medium', 'wide'],
  Body: FitnessWeekBody,
}
