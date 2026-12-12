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
  /**
   * Set when the app ships its own install icons in `public/icons/<slug>/` as `180.png`,
   * `192.png`, `512.png` and `maskable-512.png`. Without it the shell draws a placeholder.
   */
  installIcons?: 'files'
  /** Hex values, because web app manifests and icons need them outside CSS. */
  theme: { accent: string; background: string }
  integrations: readonly string[]
  status: 'active' | 'beta' | 'archived'
}
