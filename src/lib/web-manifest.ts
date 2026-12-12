import type { MetadataRoute } from 'next'
import type { AppManifest } from './app-manifest'

type Installable = Pick<AppManifest, 'name' | 'shortName' | 'theme'>

export const webManifest = (
  { name, shortName, theme }: Installable,
  path: string,
  iconSlug: string,
): MetadataRoute.Manifest => ({
  id: path,
  name,
  short_name: shortName,
  start_url: path,
  // Scope is a prefix match, so `/<slug>` covers the start page and everything under it.
  scope: path,
  display: 'standalone',
  theme_color: theme.accent,
  background_color: theme.background,
  icons: [
    { src: `/icons/${iconSlug}/192`, sizes: '192x192', type: 'image/png' },
    { src: `/icons/${iconSlug}/512`, sizes: '512x512', type: 'image/png' },
    { src: `/icons/${iconSlug}/512`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
})
