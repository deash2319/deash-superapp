import { shiftDay, shortDay } from '@/lib/hub-widgets/hub-day-label'
import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { nextPlan } from '../../domain/calendar-upcoming.entity'
import { loadCalendarRead } from '../../server/calendar-read.queries'

const NextEventBody = async () => {
  const { now, today, timeZone } = await getWidgetDay()
  const { events, badges } = await loadCalendarRead(timeZone)
  const plan = nextPlan(events, badges, now, timeZone)
  const dayWords = (day: string) =>
    day === today ? 'Today' : day === shiftDay(today, 1) ? 'Tomorrow' : shortDay(day)

  return (
    <HubWidgetCard title="Next on our calendar" href="/calendar" isHero>
      <p className="mt-1.5 line-clamp-2 text-xl font-bold break-words lg:text-[26px] lg:leading-tight">
        {plan ? plan.title : 'Nothing planned yet'}
      </p>
      <p className="mt-1 text-sm text-(--hub-surface-muted)">
        {plan
          ? [dayWords(plan.day), plan.time, plan.badge].filter(Boolean).join(' · ')
          : 'Open Calendar to add something.'}
      </p>
    </HubWidgetCard>
  )
}

export const calendarNextEventWidget: HubWidget = {
  id: 'calendar.next-event',
  name: 'Next event',
  description: 'The next plan on your shared calendar.',
  group: 'numbers',
  sizes: ['medium', 'small', 'wide', 'large'],
  Body: NextEventBody,
}
