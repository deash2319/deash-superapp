import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { loadCalendarStart } from '../../server/calendar.queries'
import { CalendarHubQuickAdd } from '../components/calendar-hub-quick-add.component'

export const calendarQuickAddWidget: HubWidget = {
  id: 'calendar.quick-add',
  name: 'Add to Calendar',
  description: 'Type “dinner fri 7pm”, or ask, as in Calendar itself.',
  group: 'utilities',
  sizes: ['wide', 'medium', 'large', 'full'],
  Body: async () => <CalendarHubQuickAdd initial={await loadCalendarStart()} />,
}
