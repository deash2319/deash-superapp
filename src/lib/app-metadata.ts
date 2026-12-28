import type { Metadata } from 'next'
import type { AppManifest } from './app-manifest'
import { installIconPath } from './web-manifest'

/** Head tags that make "Add to Home Screen" install this app under its own name and icon. */
export const appMetadata = (app: AppManifest): Metadata => ({
  title: app.name,
  manifest: `/manifests/${app.slug}`,
  icons: { apple: installIconPath(app, app.slug, '180') },
  appleWebApp: { capable: true, title: app.shortName },
})
