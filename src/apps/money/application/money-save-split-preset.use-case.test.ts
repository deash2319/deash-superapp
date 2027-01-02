import { describe, expect, it } from 'vitest'
import type { SplitPreset } from '../domain/money-split-preset.entity'
import { deleteSplitPreset } from './money-delete-split-preset.use-case'
import { saveSplitPreset } from './money-save-split-preset.use-case'
import { createMemorySplitPresetRepository } from './money-split-preset.memory-repository'

const people = { me: { id: 'me', name: 'Robin' }, partner: { id: 'partner', name: 'Sam' } }
const stops = (percents: number[]): SplitPreset[] =>
  percents.map((percent) => ({ id: `s${percent}`, personId: 'me', percent }))

const setup = (percents = [0, 50, 100]) => {
  const presets = createMemorySplitPresetRepository(stops(percents))
  const save = saveSplitPreset({ people, presets, newId: () => 'new' })
  return { presets, save, remove: deleteSplitPreset({ people, presets }) }
}
const invalid = { ok: false, error: 'invalid-input' }

describe('saveSplitPreset', () => {
  it('adds a stop', async () => {
    const { presets, save } = setup()
    const added = { id: 'new', personId: 'me', percent: 80 }
    expect(await save({ id: null, personId: 'me', percent: 80 })).toEqual({
      ok: true,
      value: added,
    })
    expect(await presets.list()).toContainEqual(added)
  })

  it('changes a stop, also to what it was', async () => {
    const { presets, save } = setup()
    expect((await save({ id: 's50', personId: 'partner', percent: 40 })).ok).toBe(true)
    expect(await presets.list()).toContainEqual({ id: 's50', personId: 'partner', percent: 40 })
    expect((await save({ id: 's50', personId: 'me', percent: 60 })).ok).toBe(true)
  })

  it('takes the copy of a changed stop along, as two phones can each add the starting stops', async () => {
    const presets = createMemorySplitPresetRepository([
      ...stops([35, 50]),
      { id: 'copy', personId: 'partner', percent: 65 },
    ])
    const save = saveSplitPreset({ people, presets, newId: () => 'new' })
    expect((await save({ id: 's35', personId: 'me', percent: 40 })).ok).toBe(true)
    expect((await presets.list()).map(({ percent }) => percent).sort()).toEqual([40, 50])
  })

  it('refuses a repeat, whichever of you it is written for', async () => {
    const { save } = setup([0, 35, 50])
    expect(await save({ id: null, personId: 'me', percent: 35 })).toEqual(invalid)
    expect(await save({ id: null, personId: 'partner', percent: 65 })).toEqual(invalid)
    expect(await save({ id: 's50', personId: 'me', percent: 35 })).toEqual(invalid)
  })

  it('refuses an eighth stop, and still changes one of seven', async () => {
    const { save } = setup([0, 20, 35, 50, 65, 80, 100])
    expect(await save({ id: null, personId: 'me', percent: 10 })).toEqual(invalid)
    expect((await save({ id: 's20', personId: 'me', percent: 10 })).ok).toBe(true)
  })

  it('refuses 100.5 and -1', async () => {
    const { save } = setup()
    expect(await save({ id: null, personId: 'me', percent: 100.5 })).toEqual(invalid)
    expect(await save({ id: null, personId: 'me', percent: -1 })).toEqual(invalid)
  })

  it('refuses a person outside the household', async () => {
    const { save } = setup()
    expect(await save({ id: null, personId: 'stranger', percent: 40 })).toEqual(invalid)
  })

  it('says when the stop to change is gone', async () => {
    const { save } = setup()
    expect(await save({ id: 'gone', personId: 'me', percent: 40 })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
