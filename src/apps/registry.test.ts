import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { installIconPath } from '@/lib/web-manifest'
import { appRegistry } from './registry'

it('finds every install icon file an app says it ships', () => {
  const sizes = ['180', '192', '512', 'maskable-512'] as const
  const missing = appRegistry
    .filter((app) => app.installIcons === 'files')
    .flatMap((app) => sizes.map((size) => `public${installIconPath(app, app.slug, size)}`))
    .filter((file) => !existsSync(file))
  expect(missing).toEqual([])
})
