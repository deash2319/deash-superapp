import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { HubFocusTimer } from './hub-focus-timer.component'

export const hubFocusWidget: HubWidget = {
  id: 'hub.focus',
  name: 'Focus timer',
  description: 'Counts down the minutes you type. Nothing is saved.',
  group: 'utilities',
  sizes: ['medium', 'small'],
  isStatic: true,
  Body: () => <HubFocusTimer />,
}
