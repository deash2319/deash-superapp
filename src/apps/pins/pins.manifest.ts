import { GalleryHorizontalIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const pinsManifest = {
  slug: 'pins',
  name: 'Places',
  shortName: 'Places',
  description: 'Where we want to go, and what we thought of it',
  icon: GalleryHorizontalIcon,
  installIcons: 'files',
  theme: { accent: '#c8894f', background: '#11100e' },
  tabs: [
    { href: '/pins/new', label: 'New' },
    { href: '/pins/settings', label: 'Settings' },
  ],
  integrations: ['claude', 'onemap', 'openstreetmap'],
  status: 'beta',
} as const satisfies AppManifest
