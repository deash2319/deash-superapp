import { HeartIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const weddingManifest = {
  slug: 'wedding',
  name: 'Wedding Planner',
  shortName: 'Wedding',
  description: 'Guests, seating, budget and to-dos for our wedding',
  icon: HeartIcon,
  installIcons: 'files',
  theme: { accent: '#4e6b58', background: '#f7f3ea' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
