// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { AssistantSource } from '@/lib/assistant/assistant.types'
import { ASK_SUGGESTIONS, askSuggestions, assistantSources } from './assistant-sources'
import { appRegistry } from './registry'

describe('assistantSources', () => {
  it('only lists registered apps, each once, under their registry names', () => {
    const slugs = assistantSources.map((source) => source.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const source of assistantSources) {
      expect(appRegistry.find((app) => app.slug === source.slug)?.name).toBe(source.name)
    }
  })

  // A list, not the registry: a newly scaffolded app has no reads until it is built.
  it('lets Ask read all eight apps', () => {
    expect(assistantSources.map((source) => source.slug)).toEqual([
      'aligner',
      'calendar',
      'fitness',
      'macros',
      'money',
      'nook',
      'pins',
      'wedding',
    ])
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

  it('gives every app at least one example question', () => {
    for (const source of assistantSources) expect(source.suggestions.length).toBeGreaterThan(0)
  })
})

describe('askSuggestions', () => {
  const source = (slug: string, suggestions: string[]): AssistantSource => ({
    slug,
    name: slug,
    reads: [],
    suggestions,
  })

  it('takes each app’s first question before anyone’s second', () => {
    expect(
      askSuggestions(
        [source('a', ['a1', 'a2']), source('b', ['b1']), source('c', ['c1', 'c2'])],
        4,
      ),
    ).toEqual(['a1', 'b1', 'c1', 'a2'])
  })

  it('shows four questions from four apps on the real screen', () => {
    const shown = askSuggestions()
    expect(shown).toHaveLength(ASK_SUGGESTIONS)
    expect(shown).toEqual(assistantSources.slice(0, 4).map((s) => s.suggestions[0]))
  })

  it('copes with no apps', () => {
    expect(askSuggestions([], 4)).toEqual([])
  })
})
