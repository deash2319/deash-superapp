import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'

// TODO(calendar): replace with Calendar's own widgets, which read real events — #11
export const nextEventSample = { title: 'Dinner date', when: 'Saturday · 7:00 pm' }
export const countdownSample = { days: 128, until: 'our next trip' }

const SampleLabel = () => (
  <span className="rounded-full border border-current px-2 py-0.5 text-[11px] text-(--hub-surface-muted) opacity-80">
    Sample data
  </span>
)

export const nextEventSampleWidget: HubWidget = {
  id: 'hub.next-event-sample',
  name: 'Next event (sample)',
  description: 'A made-up event until Calendar has its own widget.',
  group: 'numbers',
  sizes: ['large'],
  isStatic: true,
  Body: () => (
    <HubWidgetCard title="Next on our calendar" isHero action={<SampleLabel />}>
      <p className="mt-1.5 text-xl font-bold lg:text-[26px]">{nextEventSample.title}</p>
      <p className="mt-1 text-sm text-(--hub-surface-muted)">{nextEventSample.when}</p>
    </HubWidgetCard>
  ),
}

export const countdownSampleWidget: HubWidget = {
  id: 'hub.countdown-sample',
  name: 'Countdown (sample)',
  description: 'A made-up countdown until Calendar has its own widget.',
  group: 'numbers',
  sizes: ['medium'],
  isStatic: true,
  Body: () => (
    <HubWidgetCard title="Together" action={<SampleLabel />}>
      <p className="mt-2 text-[26px] font-bold">{countdownSample.days} days</p>
      <p className="mt-1 text-sm text-(--hub-muted)">to {countdownSample.until}</p>
    </HubWidgetCard>
  ),
}
