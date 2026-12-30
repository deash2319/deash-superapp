import { DumbbellIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const fitnessManifest = {
  slug: 'fitness',
  name: 'Fitness',
  shortName: 'Fitness',
  description: 'Gym or cardio today?',
  icon: DumbbellIcon,
  installIcons: 'files',
  theme: { accent: '#c8f250', background: '#101312' },
  laptop: 'hidden',
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
