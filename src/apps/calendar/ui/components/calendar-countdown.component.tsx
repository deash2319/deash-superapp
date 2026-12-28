'use client'

import { shortDay } from '@/lib/hub-widgets/hub-day-label'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import { useHubWidget } from '@/lib/hub-widgets/hub-widget.provider'
import { Button } from '@/lib/ui/button'
import type { CountdownChoice } from '../../domain/calendar-upcoming.entity'

/** Days to the event picked for this widget, or a way to pick one: none yet, or it is over. */
export const CalendarCountdown = ({ choices }: { choices: readonly CountdownChoice[] }) => {
  const { options, openSettings } = useHubWidget()
  const picked = choices.find((choice) => choice.id === options.eventId)

  if (!picked) {
    return (
      <HubWidgetCard title="Countdown">
        <p className="mt-2 text-sm text-(--hub-muted)">
          {options.eventId ? 'That event is over or was removed.' : 'Count the days to a plan.'}
        </p>
        <Button
          variant="secondary"
          className="mt-3 self-start px-3 text-sm whitespace-nowrap"
          onClick={openSettings}
        >
          Pick an event
        </Button>
      </HubWidgetCard>
    )
  }
  return (
    <HubWidgetCard title="Countdown" href={`/calendar/month?day=${picked.day}`}>
      <p className="mt-2 text-[26px] leading-tight font-bold tabular-nums">
        {picked.days === 0 ? 'Today' : picked.days === 1 ? '1 day' : `${picked.days} days`}
      </p>
      <p className="mt-1 line-clamp-2 text-sm break-words text-(--hub-muted)">
        {picked.days === 0 ? picked.title : `to ${picked.title}, ${shortDay(picked.day)}`}
      </p>
    </HubWidgetCard>
  )
}
