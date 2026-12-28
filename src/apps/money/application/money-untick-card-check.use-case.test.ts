import { describe, expect, it } from 'vitest'
import { CREATED, PARTNER, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'
import { untickCardCheck } from './money-untick-card-check.use-case'

describe('untickCardCheck', () => {
  it("undoes anyone's tick, and says when there is none", async () => {
    const cards = createMemoryCardRepository({
      cards: [testCard()],
      checks: [
        {
          id: 'check-1',
          cardId: 'card-1',
          kind: 'bill',
          period: '2027-03',
          doneBy: PARTNER,
          doneAt: CREATED,
        },
      ],
    })
    const untick = untickCardCheck({ cards })
    expect(await untick('check-1')).toEqual({ ok: true, value: null })
    expect(await cards.listChecks()).toEqual([])
    expect(await untick('check-1')).toEqual({ ok: false, error: 'not-found' })
  })
})
