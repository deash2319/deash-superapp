import { LibraryBigIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const nookManifest = {
  slug: 'nook',
  name: 'Nook',
  shortName: 'Nook',
  description: 'What we are reading, and what we thought of it',
  icon: LibraryBigIcon,
  installIcons: 'files',
  theme: { accent: '#0f5a5e', background: '#ffffff' },
  // On phones the bottom bar has the first two and the other person; the Library links the rest.
  tabs: [
    { href: '/nook', label: 'Library' },
    { href: '/nook/stats', label: 'Stats' },
    { href: '/nook/quotes', label: 'Quotes' },
    { href: '/nook/theirs', label: 'Partner’s books' },
    { href: '/nook/settings', label: 'Settings' },
  ],
  integrations: ['open-library', 'google-books'],
  status: 'beta',
} as const satisfies AppManifest
