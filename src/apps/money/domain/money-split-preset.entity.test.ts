import { describe, expect, it } from 'vitest'
import {
  isPresetTaken,
  labelledStops,
  nearestStop,
  presetsInOrder,
  splitLabel,
  splitName,
  startingPresets,
  stopsFor,
} from './money-split-preset.entity'

const [me, partner] = ['me', 'partner']
const preset = (id: string, personId: string, percent: number) => ({ id, personId, percent })

describe('stopsFor', () => {
  it('reads a stop set for the other person from my side', () =>
    expect(stopsFor([preset('a', partner, 65), preset('b', me, 50)], me)).toEqual([35, 50]))

  it('shows a split that is no longer a stop', () =>
    expect(stopsFor([preset('a', me, 0), preset('b', me, 50)], me, 70)).toEqual([0, 50, 70]))

  it('lists a split written twice once', () =>
    expect(stopsFor([preset('a', me, 65), preset('b', partner, 35)], me, 65)).toEqual([65]))
})

describe('nearestStop', () => {
  it('snaps to the nearest stop', () => expect(nearestStop(59, [0, 35, 50, 65, 100])).toBe(65))

  it('takes the lower one of two as near', () => expect(nearestStop(60, [50, 70])).toBe(50))

  it('stays where it is without stops', () => expect(nearestStop(42, [])).toBe(42))
})

describe('isPresetTaken', () => {
  it('sees the same split written for the other person as taken', () =>
    expect(isPresetTaken([preset('a', me, 65)], { personId: partner, percent: 35 })).toBe(true))

  it('leaves out the one being changed', () => {
    const draft = { personId: me, percent: 65 }
    expect(isPresetTaken([preset('a', me, 65)], { ...draft, exceptId: 'a' })).toBe(false)
    expect(isPresetTaken([preset('a', me, 50)], draft)).toBe(false)
  })
})

describe('labels', () => {
  it('writes a stop as you/them, and names it in Settings', () => {
    expect(splitLabel(35)).toBe('35/65')
    expect([0, 35, 50, 100].map((mine) => splitName(mine, 'Mei'))).toEqual([
      'Mei covers it all',
      'You 35 / Mei 65',
      '50/50',
      'You cover it all',
    ])
  })

  it('hides a label that would sit on another, never the picked one', () => {
    expect(labelledStops([0, 35, 50, 65, 100], 50)).toEqual([0, 35, 50, 65, 100])
    expect(labelledStops([50, 60, 65], 60)).toEqual([60])
    expect(labelledStops([0, 50, 55, 65, 100], 0)).toEqual([0, 50, 65, 100])
  })
})

describe('startingPresets', () => {
  it('gives five stops in the name of whoever opens Money first', () => {
    let next = 0
    expect(startingPresets(me, () => `id-${next++}`)).toEqual(
      [0, 35, 50, 65, 100].map((percent, index) => preset(`id-${index}`, me, percent)),
    )
  })
})

describe('presetsInOrder', () => {
  it('lists each stop once, lowest first from my side', () => {
    const presets = [
      { id: 'a', personId: 'me', percent: 100 },
      { id: 'b', personId: 'partner', percent: 65 },
      { id: 'c', personId: 'me', percent: 35 },
      { id: 'd', personId: 'me', percent: 0 },
    ]
    expect(presetsInOrder(presets, 'me').map(({ id }) => id)).toEqual(['d', 'b', 'a'])
    expect(presetsInOrder(presets, 'partner').map(({ id }) => id)).toEqual(['a', 'b', 'd'])
  })
})
