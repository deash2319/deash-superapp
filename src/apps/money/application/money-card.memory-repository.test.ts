import { describe, expect, it } from 'vitest'
import { CREATED, ME, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'

const check = {
  id: 'check-1',
  cardId: 'card-1',
  kind: 'bill' as const,
  period: '2027-03',
  doneBy: ME,
  doneAt: CREATED,
}
const rule = {
  id: 'rule-1',
  cardId: 'card-1',
  list: 'earns' as const,
  from: 5812,
  to: 5812,
  note: null,
  createdAt: CREATED,
}

describe('memory cards', () => {
  it('saves, finds, lists and soft-deletes a card', async () => {
    const repository = createMemoryCardRepository()
    await repository.saveCard(testCard())
    await repository.saveCard(testCard({ name: 'Renamed' }))
    expect(await repository.findCard('card-1')).toMatchObject({ name: 'Renamed' })
    expect(await repository.listCards()).toHaveLength(1)
    await repository.softDeleteCard('card-1')
    expect(await repository.findCard('card-1')).toBeNull()
    expect(await repository.listCards()).toEqual([])
  })

  it('adds, finds and soft-deletes MCC entries', async () => {
    const repository = createMemoryCardRepository({ cards: [testCard()] })
    await repository.addRules([rule, { ...rule, id: 'rule-2', from: 5411, to: 5411 }])
    expect(await repository.findRule('rule-2')).toMatchObject({ from: 5411 })
    await repository.softDeleteRule('rule-1')
    expect((await repository.listRules()).map(({ id }) => id)).toEqual(['rule-2'])
  })

  it('ticks a check once, and again after it was undone', async () => {
    const repository = createMemoryCardRepository({ cards: [testCard()] })
    expect(await repository.addCheck(check)).toBe(true)
    expect(await repository.addCheck({ ...check, id: 'check-2' })).toBe(false)
    expect(await repository.findCheckFor('card-1', 'bill', '2027-03')).toEqual(check)
    expect(await repository.findCheckFor('card-1', 'bill', '2027-04')).toBeNull()
    await repository.softDeleteCheck('check-1')
    expect(await repository.findCheck('check-1')).toBeNull()
    expect(await repository.addCheck({ ...check, id: 'check-3' })).toBe(true)
    expect((await repository.listChecks()).map(({ id }) => id)).toEqual(['check-3'])
  })
})
