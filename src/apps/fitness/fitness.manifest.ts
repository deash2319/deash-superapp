import { DumbbellIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const fitnessManifest = {
  slug: 'fitness',
  name: 'Gym',
  shortName: 'Gym',
  description: 'Lifts, cardio and an AI coach',
  icon: DumbbellIcon,
  installIcons: 'files',
  theme: { accent: '#c8f250', background: '#101312' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
