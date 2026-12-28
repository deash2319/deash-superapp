import { describe, expect, it } from 'vitest'
import { addToPot } from './money-add-to-pot.use-case'
import { deletePotContribution } from './money-delete-pot-contribution.use-case'
import { deletePot } from './money-delete-pot.use-case'
import { createMemoryPotRepository } from './money-pot.memory-repository'
import { savePot } from './money-save-pot.use-case'

const people = { me: { id: 'me', name: 'Deon' }, partner: null }
const now = () => new Date(2026, 11, 12)

const setup = () => {
  const pots = createMemoryPotRepository()
  let next = 0
  const newId = () => `id${(next += 1)}`
  return { pots, save: savePot({ pots, newId, now }), add: addToPot({ people, pots, newId, now }) }
}

describe('savePot', () => {
  it('adds a pot, then changes its target', async () => {
    const { pots, save } = setup()
    await save({ id: null, name: 'Wedding', targetCents: 2_000_000, targetOn: '2027-11-27' })
    await save({ id: 'id1', name: 'Wedding', targetCents: 2_500_000, targetOn: null })
    expect(await pots.listPots()).toEqual([
      { id: 'id1', name: 'Wedding', targetCents: 2_500_000, targetOn: null, createdAt: now() },
    ])
  })

  it('refuses a clashing name, no target and a bad date', async () => {
    const { save } = setup()
    await save({ id: null, name: 'Wedding', targetCents: 100, targetOn: null })
    for (const bad of [
      { id: null, name: 'wedding', targetCents: 100, targetOn: null },
      { id: null, name: 'Travel', targetCents: 0, targetOn: null },
      { id: null, name: 'Travel', targetCents: 100, targetOn: '2027-13-01' },
    ]) {
      expect(await save(bad)).toEqual({ ok: false, error: 'invalid-input' })
    }
  })
})

describe('addToPot', () => {
  it('puts money in and takes it out, as you', async () => {
    const { pots, save, add } = setup()
    await save({ id: null, name: 'Wedding', targetCents: 100, targetOn: null })
    await add({ potId: 'id1', amountCents: 5000, addedOn: '2026-12-12', note: null })
    await add({ potId: 'id1', amountCents: -1000, addedOn: '2026-12-12', note: 'Deposit refund' })
    expect(
      (await pots.listContributions()).map(({ amountCents, memberId }) => [amountCents, memberId]),
    ).toEqual([
      [5000, 'me'],
      [-1000, 'me'],
    ])
  })

  it('refuses zero and a pot that is not there', async () => {
    const { save, add } = setup()
    await save({ id: null, name: 'Wedding', targetCents: 100, targetOn: null })
    expect(await add({ potId: 'id1', amountCents: 0, addedOn: '2026-12-12', note: null })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(
      await add({ potId: 'nope', amountCents: 10, addedOn: '2026-12-12', note: null }),
    ).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('deletePot and deletePotContribution', () => {
  it('takes back money put in by mistake, then the pot itself', async () => {
    const { pots, save, add } = setup()
    await save({ id: null, name: 'Wedding', targetCents: 100, targetOn: null })
    await add({ potId: 'id1', amountCents: 5000, addedOn: '2026-12-12', note: null })
    const removeMoney = deletePotContribution({ pots })
    expect(await removeMoney('id2')).toEqual({ ok: true, value: null })
    expect(await pots.listContributions()).toEqual([])
    expect(await removeMoney('id2')).toEqual({ ok: false, error: 'not-found' })

    const removePot = deletePot({ pots })
    expect(await removePot('id1')).toEqual({ ok: true, value: null })
    expect(await pots.listPots()).toEqual([])
    expect(await removePot('id1')).toEqual({ ok: false, error: 'not-found' })
  })
})
