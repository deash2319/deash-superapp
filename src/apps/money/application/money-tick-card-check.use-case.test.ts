import { describe, expect, it, vi } from 'vitest'
import { CREATED, ME, PARTNER, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'
import { tickCardCheck } from './money-tick-card-check.use-case'

const setUp = (viewerId = ME) => {
  const cards = createMemoryCardRepository({
    cards: [testCard(), testCard({ id: 'card-2', ownerId: PARTNER })],
  })
  let next = 0
  const tick = tickCardCheck({
    cards,
    viewerId,
    newId: () => `check-${++next}`,
    now: () => CREATED,
  })
  return { cards, tick }
}

describe('tickCardCheck', () => {
  it("ticks off a check on the other person's card, in your name", async () => {
    const { tick } = setUp()
    const result = await tick({ cardId: 'card-2', kind: 'bill', period: '2027-03' })
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'check-1',
        cardId: 'card-2',
        kind: 'bill',
        period: '2027-03',
        doneBy: ME,
        doneAt: CREATED,
      },
    })
  })

  it('gives back the first tick when a check is ticked twice', async () => {
    const { cards, tick } = setUp()
    await tick({ cardId: 'card-1', kind: 'fee', period: '2027' })
    const again = await tick({ cardId: 'card-1', kind: 'fee', period: '2027' })
    expect(again.ok && again.value.id).toBe('check-1')
    expect(await cards.listChecks()).toHaveLength(1)
  })

  it('says it did not save when the tick vanished between the two reads', async () => {
    const { cards, tick } = setUp()
    vi.spyOn(cards, 'addCheck').mockResolvedValue(false)
    expect(await tick({ cardId: 'card-1', kind: 'fee', period: '2027' })).toEqual({
      ok: false,
      error: 'save-failed',
    })
  })

  it('says when the card is gone', async () => {
    const { tick } = setUp()
    expect(await tick({ cardId: 'nope', kind: 'bill', period: '2027-03' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it.each([
    ['a fee check for a month', { kind: 'fee' as const, period: '2027-03' }],
    ['a bill check for a year', { kind: 'bill' as const, period: '2027' }],
    ['month 13', { kind: 'expiry' as const, period: '2027-13' }],
    ['a kind that is not one', { kind: 'other' as never, period: '2027-03' }],
  ])('refuses %s', async (_, changes) => {
    const { tick } = setUp()
    expect(await tick({ cardId: 'card-1', ...changes })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
