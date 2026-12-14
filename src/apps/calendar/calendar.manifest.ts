import { CalendarDaysIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const calendarManifest = {
  slug: 'calendar',
  name: 'Calendar',
  shortName: 'Calendar',
  description: 'Events - yours mine and ours',
  icon: CalendarDaysIcon,
  theme: { accent: '#9a2f52', background: '#fbf6f1' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
