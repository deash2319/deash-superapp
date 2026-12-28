import { MessageCircleIcon } from 'lucide-react'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'

const HubAskBody = () => (
  <HubWidgetCard href="/ask" className="flex-row items-center gap-3 py-4 lg:py-4">
    <MessageCircleIcon aria-hidden className="size-6 shrink-0 text-(--hub-accent)" />
    <span>
      <span className="block font-bold">Ask about our data</span>
      <span className="block text-[13px] text-(--hub-muted)">
        Get answers from our mini apps in plain words.
      </span>
    </span>
  </HubWidgetCard>
)

export const hubAskWidget: HubWidget = {
  id: 'hub.ask',
  name: 'Ask about our data',
  description: 'Opens the chat that answers from every app.',
  group: 'utilities',
  sizes: ['full', 'medium', 'wide'],
  isStatic: true,
  Body: HubAskBody,
}
