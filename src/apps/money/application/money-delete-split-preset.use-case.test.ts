import { describe, expect, it } from 'vitest'
import { deleteSplitPreset } from './money-delete-split-preset.use-case'
import { createMemorySplitPresetRepository } from './money-split-preset.memory-repository'

const people = { me: { id: 'me', name: 'Robin' }, partner: { id: 'partner', name: 'Sam' } }

const setup = (percents: [string, number][]) => {
  const presets = createMemorySplitPresetRepository(
    percents.map(([personId, percent], index) => ({ id: `s${index}`, personId, percent })),
  )
  return { presets, remove: deleteSplitPreset({ people, presets }) }
}

describe('deleteSplitPreset', () => {
  it('removes a stop', async () => {
    const { presets, remove } = setup([
      ['me', 0],
      ['me', 50],
      ['me', 100],
    ])
    expect(await remove('s1')).toEqual({ ok: true, value: null })
    expect((await presets.list()).map(({ id }) => id)).toEqual(['s0', 's2'])
    expect(await remove('s1')).toEqual({ ok: false, error: 'not-found' })
  })

  it('refuses going below two', async () => {
    const { presets, remove } = setup([
      ['me', 0],
      ['me', 50],
    ])
    expect(await remove('s0')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await presets.list()).toHaveLength(2)
  })

  it('removes every copy of a split, as two phones can each add the starting stops', async () => {
    const { presets, remove } = setup([
      ['me', 35],
      ['partner', 65],
      ['me', 50],
      ['me', 100],
    ])
    expect((await remove('s0')).ok).toBe(true)
    expect((await presets.list()).map(({ id }) => id)).toEqual(['s2', 's3'])
  })

  it('counts two copies as one of the two that have to stay', async () => {
    const { remove } = setup([
      ['me', 35],
      ['partner', 65],
      ['me', 50],
    ])
    expect(await remove('s2')).toEqual({ ok: false, error: 'invalid-input' })
  })
})
