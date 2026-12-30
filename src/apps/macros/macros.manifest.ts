import { SaladIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const macrosManifest = {
  slug: 'macros',
  name: 'Macros',
  shortName: 'Macros',
  description: 'Count your calories for your wedding',
  icon: SaladIcon,
  installIcons: 'files',
  theme: { accent: '#2f6b38', background: '#f4f7e9' },
  laptop: 'hidden',
  integrations: ['gemini'],
  status: 'beta',
} as const satisfies AppManifest
