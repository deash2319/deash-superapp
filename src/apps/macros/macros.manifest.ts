import { SaladIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const macrosManifest = {
  slug: 'macros',
  name: 'Macros',
  shortName: 'Macros',
  description: 'Calories and macros, counted from a photo or a few words',
  icon: SaladIcon,
  installIcons: 'files',
  theme: { accent: '#2f6b38', background: '#f4f7e9' },
  integrations: ['gemini'],
  status: 'beta',
} as const satisfies AppManifest
