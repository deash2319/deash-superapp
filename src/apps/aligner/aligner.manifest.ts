import { SmileIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const alignerManifest = {
  slug: 'aligner',
  name: 'Aligner Tracker',
  shortName: 'Aligners',
  description: 'Wear time, trays and weekly photos',
  icon: SmileIcon,
  installIcons: 'files',
  theme: { accent: '#b79bea', background: '#f8f5fe' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
