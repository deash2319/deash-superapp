import Link from 'next/link'
import { shortDay, weekday } from '@/lib/hub-widgets/hub-day-label'
import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { planCounts } from '../../domain/calendar-upcoming.entity'
import { loadCalendarRead } from '../../server/calendar-read.queries'

const DAYS = 14
/** More plans than this on a day look the same: busy. */
const MOST_DOTS = 3

const plansWords = (count: number) =>
  count === 0 ? 'nothing planned' : count === 1 ? '1 plan' : `${count} plans`

/** Two weeks in a row (two rows where it is narrow), a dot per plan. A day opens in Calendar. */
const NextDaysBody = async () => {
  const { today, timeZone } = await getWidgetDay()
  const { events } = await loadCalendarRead(timeZone)
  return (
    <HubWidgetCard title="Next 14 days">
      <ul className="mt-2 grid grid-cols-7 gap-1 @xl:grid-cols-14">
        {planCounts(events, today, DAYS, timeZone).map(({ day, count }) => (
          <li key={day}>
            <Link
              href={`/calendar/month?day=${day}`}
              aria-label={`${day === today ? 'Today' : shortDay(day)}, ${plansWords(count)}`}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-[13px] text-(--hub-muted) outline-none hover:bg-(--hub-muted)/15 focus-visible:ring-3 focus-visible:ring-ring ${day === today ? 'bg-(--hub-muted)/15 font-bold' : ''}`}
            >
              {weekday(day).slice(0, 2)}
              <span className="text-lg leading-tight font-bold text-(--hub-ink)">
                {Number(day.slice(8))}
              </span>
              <span className="mt-0.5 flex h-1.5 gap-0.5">
                {Array.from({ length: Math.min(count, MOST_DOTS) }, (_, index) => (
                  <span key={index} className="size-1.5 rounded-full bg-(--hub-accent)" />
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </HubWidgetCard>
  )
}

export const calendarNextDaysWidget: HubWidget = {
  id: 'calendar.next-days',
  name: 'Next 14 days',
  description: 'Two weeks at a glance, with a dot for each plan.',
  group: 'numbers',
  sizes: ['full', 'wide', 'large'],
  Body: NextDaysBody,
}
