import { describe, expect, it } from 'vitest'
import { testBill } from '../domain/money-shared-expense.fixture'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { createMemorySettlementRepository } from './money-settlement.memory-repository'
import { settleUp, type SettleUpInput } from './money-settle-up.use-case'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'
import { undoSettlement } from './money-undo-settlement.use-case'
import type { MoneyPeople } from './money.ports'

const couple: MoneyPeople = {
  me: { id: 'me', name: 'Deon' },
  partner: { id: 'partner', name: 'Ash' },
}

/** Ash owes you 20 for the ramen, you owe Ash 5 for the taxi. */
const ramen = testBill('ramen', { amountCents: 4000, otherOwesCents: 2000 })
const taxi = testBill('taxi', { amountCents: 1000, otherOwesCents: 500, paidBy: 'partner' })
const whole: SettleUpInput = {
  id: 's1',
  amountCents: 1500,
  settledOn: '2026-12-12',
  note: null,
  balanceCents: 1500,
  settles: ['ramen', 'taxi'],
}

const setup = (bills: SharedExpense[] = [ramen, taxi], people = couple) => {
  const expenses = createMemorySharedExpenseRepository(bills)
  const settlements = createMemorySettlementRepository([], expenses)
  const run = settleUp({ people, settlements, now: () => new Date(2026, 11, 12) })
  const settledBy = async () => (await expenses.list()).map((bill) => bill.settledBy)
  return { expenses, settlements, run, settledBy, undo: undoSettlement({ settlements }) }
}

describe('settleUp', () => {
  it('records the partner paying you back everything, and settles every bill', async () => {
    const { run, settledBy } = setup()
    const result = await run(whole)
    expect(result.ok && result.value).toMatchObject({
      fromId: 'partner',
      toId: 'me',
      amountCents: 1500,
    })
    expect(await settledBy()).toEqual(['s1', 's1'])
  })

  it('records you paying a part of what you owe, which settles no bill', async () => {
    const { run, settledBy } = setup([taxi])
    const part = { ...whole, amountCents: 200, balanceCents: -500, settles: [], note: 'PayNow' }
    const result = await run(part)
    expect(result.ok && result.value).toMatchObject({
      fromId: 'me',
      toId: 'partner',
      amountCents: 200,
      note: 'PayNow',
    })
    expect(await settledBy()).toEqual([null])
  })

  it('settles bills that cancel out, with nothing paid', async () => {
    const { run, settledBy } = setup([{ ...ramen, otherOwesCents: 500 }, taxi])
    expect(await run({ ...whole, amountCents: 0, balanceCents: 0 })).toMatchObject({ ok: true })
    expect(await settledBy()).toEqual(['s1', 's1'])
  })

  it('records nothing when a bill changed or came in since the screen was read', async () => {
    const refused = { ok: false, error: 'changed-meanwhile' }
    const more = setup([ramen, taxi, testBill('cake', { otherOwesCents: 0 })])
    expect(await more.run(whole)).toEqual(refused)
    const changed = setup([{ ...ramen, otherOwesCents: 1900 }, taxi])
    expect(await changed.run(whole)).toEqual(refused)
    expect(await changed.settlements.list()).toEqual([])
  })

  it('counts a payment that is sent twice once, and refuses another one with its id', async () => {
    const { run, settlements } = setup()
    await run(whole)
    expect(await run(whole)).toMatchObject({ ok: true })
    expect(await settlements.list()).toHaveLength(1)
    expect(await run({ ...whole, amountCents: 100, settles: [] })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })
  })

  it('refuses more than is owed, a part that says it settles, and a day that is none', async () => {
    const { run } = setup()
    for (const wrong of [
      { amountCents: 1600, settles: [] },
      { amountCents: 0, settles: [] },
      { amountCents: 100 },
      { amountCents: 1.5, settles: [] },
      { settledOn: '2026-13-01' },
    ]) {
      expect(await run({ ...whole, ...wrong })).toEqual({ ok: false, error: 'invalid-input' })
    }
  })

  it('says when there is nothing to settle', async () => {
    const nothing = { ok: false, error: 'nothing-to-settle' }
    const even = { ...whole, amountCents: 0, balanceCents: 0, settles: [] }
    expect(await setup([]).run(even)).toEqual(nothing)
    expect(await setup([ramen], { ...couple, partner: null }).run(whole)).toEqual(nothing)
  })
})

describe('undoSettlement', () => {
  it('takes back a payment, once, and opens its bills', async () => {
    const { run, undo, settlements, settledBy } = setup()
    await run(whole)
    expect(await undo('s1')).toEqual({ ok: true, value: null })
    expect(await settlements.list()).toEqual([])
    expect(await settledBy()).toEqual([null, null])
    expect(await undo('s1')).toEqual({ ok: false, error: 'not-found' })
  })

  it('leaves a payment undone when it is sent again', async () => {
    const { run, undo, settlements } = setup()
    await run(whole)
    await undo('s1')
    expect(await run(whole)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await settlements.list()).toEqual([])
  })
})
