import type { LucideIcon } from 'lucide-react'

/** One of an app's main screens, as its bottom bar and the desktop sidebar list it (ADR-0021). */
export type AppTab = { href: string; label: string }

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
  /**
   * The app's main screens, in order, for the desktop sidebar and the app's own bottom bar.
   * Without it the sidebar shows the app as one line. The first tab is the app's home and is
   * marked only on its exact address.
   */
  tabs?: readonly AppTab[]
  integrations: readonly string[]
  status: 'active' | 'beta' | 'archived'
}
