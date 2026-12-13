// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { assistantSources } from './assistant-sources'
import { appRegistry } from './registry'

describe('assistantSources', () => {
  it('only lists registered apps, each once, under their registry names', () => {
    const slugs = assistantSources.map((source) => source.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const source of assistantSources) {
      expect(appRegistry.find((app) => app.slug === source.slug)?.name).toBe(source.name)
    }
  })

  it('gives every read a unique id that starts with its app slug', () => {
    const ids = assistantSources.flatMap((source) => source.reads.map((read) => read.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const source of assistantSources) {
      for (const read of source.reads) expect(read.id.startsWith(`${source.slug}.`)).toBe(true)
    }
  })

  it('describes every read so the AI can choose', () => {
    for (const read of assistantSources.flatMap((source) => source.reads)) {
      expect(read.label.length).toBeGreaterThan(0)
      expect(read.description.length).toBeGreaterThan(20)
    }
  })
})
