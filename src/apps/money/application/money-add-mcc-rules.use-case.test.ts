import { describe, expect, it } from 'vitest'
import { addMccRules } from './money-add-mcc-rules.use-case'
import { CREATED, ME, PARTNER, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'

const setUp = () => {
  const cards = createMemoryCardRepository({
    cards: [testCard(), testCard({ id: 'card-2', ownerId: PARTNER })],
  })
  let next = 0
  const add = addMccRules({
    cards,
    viewerId: ME,
    newId: () => `rule-${++next}`,
    now: () => CREATED,
  })
  return { cards, add }
}

describe('addMccRules', () => {
  it('adds each code or run as its own entry', async () => {
    const { cards, add } = setUp()
    const result = await add({
      cardId: 'card-1',
      list: 'earns',
      ranges: [
        { from: 5811, to: 5814 },
        { from: 5411, to: 5411 },
      ],
      note: ' Dining ',
    })
    expect(result).toEqual({ ok: true, value: 2 })
    expect(await cards.listRules()).toEqual([
      {
        id: 'rule-1',
        cardId: 'card-1',
        list: 'earns',
        from: 5811,
        to: 5814,
        note: 'Dining',
        createdAt: CREATED,
      },
      {
        id: 'rule-2',
        cardId: 'card-1',
        list: 'earns',
        from: 5411,
        to: 5411,
        note: 'Dining',
        createdAt: CREATED,
      },
    ])
  })

  it('skips codes already on that list, but not ones on the other list', async () => {
    const { cards, add } = setUp()
    await add({ cardId: 'card-1', list: 'earns', ranges: [{ from: 5812, to: 5812 }], note: null })
    const again = await add({
      cardId: 'card-1',
      list: 'earns',
      ranges: [
        { from: 5812, to: 5812 },
        { from: 5813, to: 5813 },
        { from: 5813, to: 5813 },
      ],
      note: null,
    })
    expect(again).toEqual({ ok: true, value: 1 })
    const other = await add({
      cardId: 'card-1',
      list: 'excluded',
      ranges: [{ from: 5812, to: 5812 }],
      note: null,
    })
    expect(other).toEqual({ ok: true, value: 1 })
    expect(await cards.listRules()).toHaveLength(3)
  })

  it("will not change the other person's card", async () => {
    const { cards, add } = setUp()
    const result = await add({
      cardId: 'card-2',
      list: 'earns',
      ranges: [{ from: 5812, to: 5812 }],
      note: null,
    })
    expect(result).toEqual({ ok: false, error: 'not-yours' })
    expect(await cards.listRules()).toEqual([])
  })

  it('says when the card is gone', async () => {
    const { add } = setUp()
    const result = await add({
      cardId: 'nope',
      list: 'earns',
      ranges: [{ from: 5812, to: 5812 }],
      note: null,
    })
    expect(result).toEqual({ ok: false, error: 'not-found' })
  })

  it.each([
    ['no codes', { ranges: [] }],
    ['a backwards run', { ranges: [{ from: 5814, to: 5811 }] }],
    ['a five-digit code', { ranges: [{ from: 10000, to: 10000 }] }],
    ['a list that is not one', { list: 'maybe' as never }],
    ['a long note', { note: 'x'.repeat(121) }],
    [
      'too many codes',
      { ranges: Array.from({ length: 101 }, (_, index) => ({ from: index, to: index })) },
    ],
  ])('refuses %s', async (_, changes) => {
    const { add } = setUp()
    const input = {
      cardId: 'card-1',
      list: 'earns' as const,
      ranges: [{ from: 5812, to: 5812 }],
      note: null,
      ...changes,
    }
    expect(await add(input)).toEqual({ ok: false, error: 'invalid-input' })
  })
})
