import { describe, expect, it } from 'vitest'
import { widgetIdSchema } from '@/lib/hub-widgets/hub-widget.entity'
import { appRegistry } from './registry'
import { appWidgets, hubApps } from './widget-sources'

describe('appWidgets', () => {
  it('gives every live app a link', () => {
    for (const { slug } of hubApps) {
      expect(appWidgets.some((widget) => widget.id === `${slug}.link`)).toBe(true)
    }
  })

  it('gives every widget its own id, starting with its app’s slug', () => {
    const ids = appWidgets.map((widget) => widget.id)
    expect(new Set(ids).size).toBe(ids.length)
    const slugs = appRegistry.map((app) => app.slug)
    for (const id of ids) {
      expect(widgetIdSchema.safeParse(id).success).toBe(true)
      expect(slugs).toContain(id.split('.')[0])
    }
  })
})
