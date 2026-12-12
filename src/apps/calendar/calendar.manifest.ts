import { CalendarDaysIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const calendarManifest = {
  slug: 'calendar',
  name: 'deashcal',
  shortName: 'deashcal',
  description: 'Shared calendar',
  icon: CalendarDaysIcon,
  theme: { accent: '#9a2f52', background: '#fbf6f1' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
