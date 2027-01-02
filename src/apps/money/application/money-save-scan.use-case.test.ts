import { describe, expect, it } from 'vitest'
import { deleteFriendBill } from './money-delete-friend-bill.use-case'
import { deleteSharedExpense } from './money-delete-shared-expense.use-case'
import { testFriendRepositories, testNow, testPeople } from './money-friend.fixture'
import { saveFriendBill } from './money-save-friend-bill.use-case'
import { saveScan, type ScanDraft } from './money-save-scan.use-case'
import { createMemoryScanRepository } from './money-scan.memory-repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

const setup = () => {
  const { friends, friendBills } = testFriendRepositories()
  const expenses = createMemorySharedExpenseRepository()
  const scans = createMemoryScanRepository([], { expenses, friendBills })
  let next = 0
  const deps = {
    people: testPeople,
    friends,
    friendBills,
    expenses,
    scans,
    newId: () => `id${(next += 1)}`,
    now: () => testNow,
  }
  return { ...deps, run: saveScan(deps) }
}

const item = (id: string, amountCents: number, ...had: string[]) => ({
  id,
  name: id,
  amountCents,
  had,
})

const steamboat: ScanDraft = {
  id: 'scan',
  isNew: true,
  spentOn: '2026-12-12',
  description: 'Steamboat House',
  payer: { kind: 'member', id: 'me' },
  servicePercent: 10,
  gstPercent: 9,
  present: ['me', 'partner', 'mei', 'jun'],
  items: [
    item('Steamboat set', 4800, 'me', 'partner', 'mei', 'jun'),
    item('Prawn paste', 1500, 'me', 'mei'),
    item('Beer', 1200, 'jun'),
  ],
  newFriends: [],
  seen: null,
}
const dinner: ScanDraft = {
  ...steamboat,
  description: 'Jumbo Seafood',
  present: ['me', 'partner'],
  items: [
    item('Chilli crab', 6800, 'me', 'partner'),
    item('Salted egg squid', 1800, 'me', 'partner'),
    item('Teh peng x2', 560, 'me', 'partner'),
    item('Durian dessert', 900, 'partner'),
    item('Beer', 1400, 'me'),
  ],
}

describe('saveScan with friends', () => {
  it('puts the two of you’s shares in Us and the friends’ parts in Friends', async () => {
    const { run, expenses, friendBills, scans } = setup()
    expect((await run(steamboat)).ok).toBe(true)
    expect(await expenses.findByScan('scan')).toMatchObject({
      description: 'Steamboat House',
      paidBy: 'me',
      amountCents: 3777,
      otherOwesCents: 1439,
      items: [],
    })
    const bill = await friendBills.findByScan('scan')
    expect(bill).toMatchObject({ amountCents: 8993, present: steamboat.present })
    expect(bill?.shares.map(({ friendId, owesCents }) => [friendId, owesCents])).toEqual([
      ['mei', 2338],
      ['jun', 2878],
    ])
    expect((await scans.findById('scan'))?.items.map(({ position }) => position)).toEqual([0, 1, 2])
  })

  it('has each of you owe the friend who paid, and nothing in Us', async () => {
    const { run, expenses, friendBills } = setup()
    await run({ ...steamboat, payer: { kind: 'friend', id: 'mei' } })
    expect(await expenses.list()).toEqual([])
    expect((await friendBills.findByScan('scan'))?.shares).toMatchObject([
      { friendId: 'mei', memberId: 'me', direction: 'to-friend', owesCents: 2338 },
      { friendId: 'mei', memberId: 'partner', direction: 'to-friend', owesCents: 1439 },
    ])
  })

  it('saves friends typed on it first', async () => {
    const { run, friends } = setup()
    const draft = {
      ...steamboat,
      present: ['me', 'kai'],
      items: [item('Tea', 400, 'me', 'kai')],
      newFriends: [{ id: 'kai', name: ' Kai ' }],
    }
    expect((await run(draft)).ok).toBe(true)
    expect(await friends.listFriends()).toContainEqual(
      expect.objectContaining({ id: 'kai', name: 'Kai' }),
    )
  })

  it('counts once when it is sent twice', async () => {
    const { run, expenses, friendBills } = setup()
    await run(steamboat)
    await run(steamboat)
    expect(await expenses.list()).toHaveLength(1)
    expect((await friendBills.list()).filter(({ scanId }) => scanId)).toHaveLength(1)
  })
})

describe('saveScan on a saved receipt', () => {
  it('changes both parts, and keeps what is settled, the note and the category', async () => {
    const { run, expenses, friendBills, scans } = setup()
    await run(steamboat)
    const [expense, bill] = [
      await expenses.findByScan('scan'),
      await friendBills.findByScan('scan'),
    ]
    if (!expense || !bill) throw new Error('nothing saved')
    await expenses.save({ ...expense, note: 'Birthday', categoryId: 'food', settledBy: 'paid' })
    await friendBills.save({
      ...bill,
      shares: bill.shares.map((share) => ({ ...share, settledBy: 'paid' })),
    })
    const edit = {
      ...steamboat,
      isNew: false,
      description: 'Steamboat',
      items: [item('Steamboat set', 4000, 'me', 'partner', 'mei', 'jun')],
      seen: await scans.findById('scan'),
    }
    expect((await run(edit)).ok).toBe(true)
    expect(await expenses.findByScan('scan')).toMatchObject({
      id: expense.id,
      description: 'Steamboat',
      note: 'Birthday',
      categoryId: 'food',
      settledBy: 'paid',
      otherOwesCents: 1199,
    })
    const after = await friendBills.findByScan('scan')
    expect(after).toMatchObject({ id: bill.id, description: 'Steamboat' })
    expect(after?.shares.map(({ id, settledBy }) => [id, settledBy])).toEqual(
      bill.shares.map(({ id }) => [id, 'paid']),
    )
  })

  it('takes a part away when nobody in it owes anything any more', async () => {
    const { run, friendBills, expenses, scans } = setup()
    await run(steamboat)
    const justUs = { ...steamboat, isNew: false, present: ['me', 'partner'], items: dinner.items }
    expect((await run(justUs)).ok).toBe(true)
    expect(await friendBills.findByScan('scan')).toBeNull()
    expect(await expenses.findByScan('scan')).toMatchObject({ otherOwesCents: 6571 })
    expect(await scans.findById('scan')).not.toBeNull()
  })

  it('leaves it alone when the other of you changed it since it was opened', async () => {
    const { run, scans } = setup()
    await run(steamboat)
    const seen = await scans.findById('scan')
    const edit = { ...steamboat, isNew: false, seen }
    await run({ ...edit, description: 'Ash’s name for it' })
    expect(await run({ ...edit, description: 'Mine' })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })
  })

  it('says when it is gone', async () => {
    const { run, scans } = setup()
    expect(await run({ ...steamboat, isNew: false })).toEqual({ ok: false, error: 'not-found' })
    await run(steamboat)
    await scans.softDelete('scan')
    expect(await run(steamboat)).toEqual({ ok: false, error: 'not-found' })
  })

  it('keeps one bill when a friend is added after the answer got lost', async () => {
    const { run, expenses } = setup()
    await run({ ...dinner })
    await run(steamboat)
    expect(await expenses.list()).toMatchObject([{ id: 'scan', amountCents: 3777, items: [] }])
  })

  it('takes the bill in Us away when nothing of the receipt is left for it', async () => {
    const { run, expenses } = setup()
    await run(dinner)
    const paidByMei = { ...steamboat, payer: { kind: 'friend', id: 'mei' } } as const
    expect((await run(paidByMei)).ok).toBe(true)
    expect(await expenses.list()).toEqual([])
  })
})

describe('saveScan with only the two of you', () => {
  it('is an ordinary bill in Us with its items, as before', async () => {
    const { run, expenses, scans } = setup()
    await run(dinner)
    const [saved] = await expenses.list()
    expect(saved).toMatchObject({
      amountCents: 13741,
      otherOwesCents: 6571,
      servicePercent: 10,
      gstPercent: 9,
      scanId: null,
    })
    expect(saved?.items.map(({ name, forWhom }) => [name, forWhom])).toEqual([
      ['Chilli crab', 'both'],
      ['Salted egg squid', 'both'],
      ['Teh peng x2', 'both'],
      ['Durian dessert', 'other'],
      ['Beer', 'payer'],
    ])
    expect(await scans.findById('scan')).toBeNull()
  })

  it('keeps what was made of it when it is sent again after the answer got lost', async () => {
    const { run, expenses } = setup()
    await run(dinner)
    const [saved] = await expenses.list()
    if (!saved) throw new Error('nothing saved')
    const since = { categoryId: 'food', sortedBy: 'auto' as const, isToSort: false, note: 'Yum' }
    await expenses.save({ ...saved, ...since })
    expect(await run(dinner)).toMatchObject({ ok: true, value: { expense: since } })
    expect(await expenses.list()).toEqual([{ ...saved, ...since }])
  })

  it('takes everything as owed when whoever paid had nothing', async () => {
    const { run, expenses } = setup()
    await run({
      ...dinner,
      payer: { kind: 'member', id: 'partner' },
      items: [item('Beer', 1000, 'me')],
    })
    expect(await expenses.list()).toMatchObject([{ paidBy: 'partner', otherOwesCents: 1199 }])
  })
})

describe('saveScan refuses', () => {
  it('what cannot be right', async () => {
    const { run, scans, expenses } = setup()
    const wrong: Partial<ScanDraft>[] = [
      { description: ' ' },
      { spentOn: '2026-02-30' },
      { servicePercent: 50 },
      { gstPercent: Number.NaN },
      { items: [] },
      { items: [item(' ', 100, 'me')] },
      { items: [item('Rice', 0, 'me')] },
      { items: [item('Rice', 100)] },
      { items: [item('Rice', 100, 'me', 'me')] },
      { items: [item('Rice', 100, 'someone not there')] },
      { items: [item('Voucher', -500, 'me', 'mei')] },
      { present: ['me', 'me', 'mei'] },
      { present: ['me', 'mei', 'a stranger'] },
      { payer: { kind: 'friend', id: 'me' } },
      { payer: { kind: 'member', id: 'mei' } },
      { present: ['me', 'mei'], items: [item('Mine alone', 100, 'me')] },
      { newFriends: [{ id: 'kai', name: ' ' }] },
    ]
    for (const change of wrong) {
      expect(await run({ ...steamboat, ...change })).toEqual({ ok: false, error: 'invalid-input' })
    }
    expect(await scans.findById('scan')).toBeNull()
    expect(await expenses.list()).toEqual([])
  })

  it('changing the friends’ part by itself', async () => {
    const deps = setup()
    await deps.run(steamboat)
    const bill = await deps.friendBills.findByScan('scan')
    const result = await saveFriendBill(deps)({
      id: bill?.id ?? '',
      isNew: false,
      spentOn: '2026-12-12',
      description: 'Half',
      note: null,
      amountCents: 100,
      present: ['me', 'mei'],
      payer: { kind: 'member', id: 'me' },
      exact: null,
      newFriends: [],
      seen: null,
    })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })
})

describe('deleting a part of a receipt', () => {
  it('deletes all of it, from either side', async () => {
    for (const from of ['us', 'friends'] as const) {
      const deps = setup()
      await deps.run(steamboat)
      const expense = await deps.expenses.findByScan('scan')
      const bill = await deps.friendBills.findByScan('scan')
      await (from === 'us'
        ? deleteSharedExpense(deps)(expense?.id ?? '')
        : deleteFriendBill(deps)(bill?.id ?? ''))
      expect(await deps.scans.findById('scan')).toBeNull()
      expect(await deps.expenses.list()).toEqual([])
      expect(await deps.friendBills.findByScan('scan')).toBeNull()
    }
  })
})
