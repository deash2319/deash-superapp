import { HeartIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'
import { WEDDING_TABS } from './domain/wedding.constants'

export const weddingManifest = {
  slug: 'wedding',
  name: 'Wedding Planner',
  shortName: 'Wedding',
  description: 'Guests, seating, budget and to-dos for our wedding',
  icon: HeartIcon,
  installIcons: 'files',
  theme: { accent: '#4e6b58', background: '#f7f3ea' },
  // On phones Settings sits behind Home's gear; the desktop sidebar lists it with the tabs.
  tabs: [...WEDDING_TABS, { href: '/wedding/settings', label: 'Settings' }],
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
