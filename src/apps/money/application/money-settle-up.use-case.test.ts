import { describe, expect, it } from 'vitest'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { createMemorySettlementRepository } from './money-settlement.memory-repository'
import { settleUp } from './money-settle-up.use-case'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'
import type { MoneyPeople } from './money.ports'

const couple: MoneyPeople = {
  me: { id: 'me', name: 'Deon' },
  partner: { id: 'partner', name: 'Ash' },
}

const bill = (paidBy: string, amountCents: number): SharedExpense => ({
  id: `${paidBy}-${amountCents}`,
  spentOn: '2026-12-01',
  description: 'Bill',
  amountCents,
  categoryId: null,
  paidBy,
  otherOwesCents: amountCents / 2,
  servicePercent: null,
  gstPercent: null,
  items: [],
  note: null,
  createdBy: paidBy,
  createdAt: new Date(2026, 11, 1),
})

const setup = (bills: SharedExpense[], people = couple) => {
  const settlements = createMemorySettlementRepository()
  const run = settleUp({
    people,
    expenses: createMemorySharedExpenseRepository(bills),
    settlements,
    newId: () => 's1',
    now: () => new Date(2026, 11, 12),
  })
  return { settlements, run }
}

describe('settleUp', () => {
  it('records the partner paying you back the whole balance', async () => {
    const { run } = setup([bill('me', 148000), bill('partner', 66000)])
    const result = await run({ amountCents: null, settledOn: '2026-12-12', note: null })
    expect(result.ok && result.value).toMatchObject({
      fromId: 'partner',
      toId: 'me',
      amountCents: 41000,
    })
  })

  it('records you paying back part of what you owe', async () => {
    const { run } = setup([bill('partner', 10000)])
    const result = await run({ amountCents: 2000, settledOn: '2026-12-12', note: 'PayNow' })
    expect(result.ok && result.value).toMatchObject({
      fromId: 'me',
      toId: 'partner',
      amountCents: 2000,
      note: 'PayNow',
    })
  })

  it('refuses more than is owed, and says when there is nothing to settle', async () => {
    expect(
      await setup([bill('partner', 10000)]).run({
        amountCents: 9000,
        settledOn: '2026-12-12',
        note: null,
      }),
    ).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await setup([]).run({ amountCents: null, settledOn: '2026-12-12', note: null })).toEqual(
      {
        ok: false,
        error: 'nothing-to-settle',
      },
    )
    expect(
      await setup([bill('me', 100)], { ...couple, partner: null }).run({
        amountCents: null,
        settledOn: '2026-12-12',
        note: null,
      }),
    ).toEqual({ ok: false, error: 'nothing-to-settle' })
  })
})
