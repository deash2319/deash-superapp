import { WalletIcon } from 'lucide-react'
import type { AppManifest } from '@/lib/app-manifest'

export const moneyManifest = {
  slug: 'money',
  name: 'Money',
  shortName: 'Money',
  description: 'Where is your money going?',
  icon: WalletIcon,
  installIcons: 'files',
  theme: { accent: '#0b5f5f', background: '#eef4f3' },
  integrations: [],
  status: 'beta',
} as const satisfies AppManifest
