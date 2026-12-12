import type { LucideIcon } from 'lucide-react'

/** What the shell needs to know about an app: directory entry and install settings. */
export type AppManifest = {
  /** Route, database schema and `data-app` value. */
  slug: string
  name: string
  shortName: string
  /** One line under the name on the hub tile. */
  description: string
  icon: LucideIcon
  /** Hex values, because web app manifests and icons need them outside CSS. */
  theme: { accent: string; background: string }
  integrations: readonly string[]
  status: 'active' | 'beta' | 'archived'
}
