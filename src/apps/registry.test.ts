// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { installIconPath } from '@/lib/web-manifest'
import { appRegistry } from './registry'

const file = (...parts: string[]) => join(process.cwd(), 'src', ...parts)

describe('appRegistry', () => {
  it('has unique, lower-case slugs', () => {
    const slugs = appRegistry.map((app) => app.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z][a-z0-9-]*$/)
  })

  it('has no slug that starts another, because install scope is a prefix match', () => {
    const slugs = appRegistry.map((app) => app.slug)
    for (const slug of slugs) {
      expect(slugs.filter((other) => other.startsWith(slug))).toEqual([slug])
    }
  })

  it.each(appRegistry.map((app) => app.slug))('%s has a route and its own theme', (slug) => {
    // The first page may sit in a route group, which is not part of its address.
    const route = file('app', '(apps)', slug)
    const groups = readdirSync(route).filter((name) => name.startsWith('('))
    const pages = ['', ...groups].map((group) => join(route, group, 'page.tsx'))
    expect(pages.filter((page) => existsSync(page))).toHaveLength(1)
    const theme = readFileSync(file('apps', slug, `${slug}.theme.css`), 'utf8')
    expect(theme).toContain(`[data-app='${slug}']`)
    expect(theme).toContain('--app-tile:')
    const themes = readFileSync(file('apps', 'themes.css'), 'utf8')
    expect(themes).toContain(`./${slug}/${slug}.theme.css`)
  })

  it('ships every install icon file an app says it has', () => {
    const sizes = ['180', '192', '512', 'maskable-512'] as const
    const missing = appRegistry
      .filter((app) => app.installIcons === 'files')
      .flatMap((app) => sizes.map((size) => join('public', installIconPath(app, app.slug, size))))
      .filter((path) => !existsSync(join(process.cwd(), path)))
    expect(missing).toEqual([])
  })
})
