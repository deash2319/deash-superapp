import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { saveMoodToday } from '@/lib/moods/mood.actions'
import { loadMoodsToday } from '@/lib/moods/mood.queries'
import { HubMood } from './hub-mood.component'

export const hubMoodWidget: HubWidget = {
  id: 'hub.mood',
  name: 'Mood',
  description: 'A face for today. You both see each other’s.',
  group: 'utilities',
  sizes: ['medium', 'wide'],
  Body: async () => <HubMood {...await loadMoodsToday()} save={saveMoodToday} />,
}
