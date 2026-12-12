import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appRegistry } from '@/apps/registry'
import { installIconPath, webManifest } from './web-manifest'

const theme = { accent: '#000000', background: '#ffffff' }

describe('install icons', () => {
  it('uses the drawn placeholder when an app ships no icons', () => {
    const manifest = webManifest({ name: 'Demo', shortName: 'Demo', theme }, '/demo', 'demo')
    expect(manifest.icons?.map((icon) => icon.src)).toEqual([
      '/icons/demo/192',
      '/icons/demo/512',
      '/icons/demo/512',
    ])
  })

  it("uses an app's own files, with its maskable version for masking", () => {
    const app = { name: 'Demo', shortName: 'Demo', theme, installIcons: 'files' as const }
    const manifest = webManifest(app, '/demo', 'demo')
    expect(manifest.icons?.at(-1)).toMatchObject({
      src: '/icons/demo/maskable-512.png',
      purpose: 'maskable',
    })
    expect(installIconPath(app, 'demo', '180')).toBe('/icons/demo/180.png')
  })

  it('finds every icon file an app says it ships', () => {
    const sizes = ['180', '192', '512', 'maskable-512'] as const
    const missing = appRegistry
      .filter((app) => app.installIcons === 'files')
      .flatMap((app) => sizes.map((size) => `public${installIconPath(app, app.slug, size)}`))
      .filter((file) => !existsSync(file))
    expect(missing).toEqual([])
  })
})
