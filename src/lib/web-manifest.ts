import type { MetadataRoute } from 'next'
import type { AppManifest } from './app-manifest'

type Installable = Pick<AppManifest, 'name' | 'shortName' | 'theme' | 'installIcons'>
type IconSize = '180' | '192' | '512' | 'maskable-512'

/** The app's own PNG when it ships them, otherwise the drawn placeholder. */
export const installIconPath = (
  { installIcons }: Pick<AppManifest, 'installIcons'>,
  iconSlug: string,
  size: IconSize,
) => {
  if (installIcons === 'files') return `/icons/${iconSlug}/${size}.png`
  return `/icons/${iconSlug}/${size === 'maskable-512' ? '512' : size}`
}

export const webManifest = (
  { name, shortName, theme, installIcons }: Installable,
  path: string,
  iconSlug: string,
): MetadataRoute.Manifest => {
  const icon = (size: IconSize) => installIconPath({ installIcons }, iconSlug, size)
  return {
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
      { src: icon('192'), sizes: '192x192', type: 'image/png' },
      { src: icon('512'), sizes: '512x512', type: 'image/png' },
      { src: icon('maskable-512'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
