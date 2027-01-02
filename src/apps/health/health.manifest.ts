import { HeartPulseIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const healthManifest = {
  slug: 'health',
  name: 'Health',
  shortName: 'Health',
  description: 'Food and training together, on a laptop',
  icon: HeartPulseIcon,
  theme: { accent: '#b8641a', background: '#f5f6f4' },
  tabs: [
    { href: '/health', label: 'This week' },
    { href: '/health/trends', label: 'Trends' },
    { href: '/health/plan', label: 'Plan' },
    { href: '/health/history', label: 'History' },
    { href: '/health/body', label: 'Body' },
    { href: '/health/friends', label: 'Friends' },
  ],
  laptop: 'only',
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
