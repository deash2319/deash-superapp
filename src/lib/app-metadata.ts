import type { Metadata } from 'next'
import type { AppManifest } from './app-manifest'

/** Head tags that make "Add to Home Screen" install this app under its own name and icon. */
export const appMetadata = ({ slug, name, shortName }: AppManifest): Metadata => ({
  title: name,
  manifest: `/manifests/${slug}`,
  icons: { apple: `/icons/${slug}/180` },
  appleWebApp: { capable: true, title: shortName },
})
