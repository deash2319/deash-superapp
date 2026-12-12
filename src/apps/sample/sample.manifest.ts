import type { AppManifest } from '@/lib/app-manifest'

export const sampleManifest = {
  slug: 'sample',
  name: 'Sample',
  shortName: 'Sample',
  theme: { accent: '#0f766e', background: '#f0fdfa' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
