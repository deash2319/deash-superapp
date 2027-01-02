import { describe, expect, it } from 'vitest'
import { versionOf, versionOfDraft } from '../domain/money-bill-version.entity'
import type { SharedExpenseDraft } from '../domain/money-shared-expense-draft.entity'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { testBill } from '../domain/money-shared-expense.fixture'
import { testCategory } from '../domain/money-category.fixture'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { deleteSharedExpense } from './money-delete-shared-expense.use-case'
import { testFriendRepositories } from './money-friend.fixture'
import { createMemoryScanRepository } from './money-scan.memory-repository'
import { deleteCategory } from './money-delete-category.use-case'
import { saveSharedExpense } from './money-save-shared-expense.use-case'
import { createMemorySharedRuleRepository } from './money-shared-rule.memory-repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }

/** $10 for you, $20 for Ash and $6 shared, with 10% service: Ash owes $25.30 of $39.60. */
const dinner: SharedExpense = {
  id: 'dinner',
  spentOn: '2026-12-01',
  description: 'Jumbo',
  amountCents: 3960,
  categoryId: null,
  paidBy: 'me',
  otherOwesCents: 2530,
  otherOwesPercent: null,
  servicePercent: 10,
  gstPercent: 0,
  items: [
    { id: 'i1', name: 'Crab', amountCents: 1000, forWhom: 'payer', position: 0 },
    { id: 'i2', name: 'Squid', amountCents: 2000, forWhom: 'other', position: 1 },
    { id: 'i3', name: 'Tea', amountCents: 600, forWhom: 'both', position: 2 },
  ],
  note: null,
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
  createdBy: 'me',
  createdAt: new Date(2026, 11, 1),
}

const setup = (seed: SharedExpense[] = []) => {
  const expenses = createMemorySharedExpenseRepository(seed)
  const sharedRules = createMemorySharedRuleRepository()
  const run = saveSharedExpense({
    people,
    expenses,
    sharedRules,
    categories: createMemoryCategoryRepository('me', [
      testCategory({ id: 'transport' }),
      {
        id: 'groceries',
        ownerId: null,
        name: 'Groceries',
        icon: null,
        parentId: null,
        monthlyBudgetCents: null,
        position: 0,
        split: null,
      },
      {
        id: 'food',
        ownerId: 'me',
        name: 'Food',
        icon: null,
        parentId: null,
        monthlyBudgetCents: null,
        position: 0,
        split: null,
      },
    ]),
    now: () => new Date(2026, 11, 12),
  })
  return { expenses, sharedRules, run }
}

const draft = (overrides: Partial<SharedExpenseDraft> = {}): SharedExpenseDraft => ({
  id: 'e1',
  isNew: true,
  spentOn: '2026-12-10',
  description: 'Sheng Siong',
  amountCents: 4201,
  overseas: null,
  categoryId: 'groceries',
  paidBy: 'partner',
  splitMode: 'half',
  customCents: 0,
  percentSplit: null,
  note: null,
  ...overrides,
})

describe('saveSharedExpense', () => {
  it('adds a bill either of you paid, split in half', async () => {
    const { expenses, run } = setup()
    const result = await run(draft())
    expect(result.ok && result.value).toMatchObject({
      paidBy: 'partner',
      otherOwesCents: 2100,
      createdBy: 'me',
    })
    expect(await expenses.list()).toHaveLength(1)
  })

  it('adds a new bill under the id it was given', async () => {
    const { run } = setup()
    expect(await run(draft({ id: 'made-here' }))).toMatchObject({
      ok: true,
      value: { id: 'made-here' },
    })
  })

  it('sending the same new bill twice leaves one', async () => {
    const { expenses, run } = setup()
    await run(draft())
    expect((await run(draft())).ok).toBe(true)
    expect(await expenses.list()).toHaveLength(1)
  })

  it('a new bill sent again after the other person deleted it stays deleted', async () => {
    const { expenses, run } = setup()
    await run(draft())
    await expenses.softDelete('e1')
    expect((await run(draft())).ok).toBe(true)
    expect(await expenses.list()).toEqual([])
  })

  it('a retried add after the other person edited it leaves their edit', async () => {
    const { expenses, run } = setup()
    await run(draft({ paidBy: 'me' }))
    await run(draft({ paidBy: 'me', isNew: false, splitMode: 'custom', customCents: 1470 }))
    const again = await run(draft({ paidBy: 'me' }), 'me', [
      versionOfDraft(draft({ paidBy: 'me' }), null),
    ])
    expect(again).toMatchObject({ ok: true, value: { otherOwesCents: 1470 } })
    expect((await expenses.findById('e1'))?.otherOwesCents).toBe(1470)
  })

  it('refuses an edit of what the other person changed since it was opened', async () => {
    const { expenses, run } = setup()
    await run(draft())
    const opened = [versionOfDraft(draft(), null)]
    await run(draft({ isNew: false, amountCents: 9000 }))
    const late = draft({ isNew: false, amountCents: 5000 })
    expect(await run(late, 'me', opened)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect((await expenses.findById('e1'))?.amountCents).toBe(9000)
    // Only the note: both changes stay.
    expect((await run(draft({ isNew: false, note: 'Milk' }), 'me', opened)).ok).toBe(true)
    expect(await expenses.findById('e1')).toMatchObject({ amountCents: 9000, note: 'Milk' })
  })

  it('an edit of a bill that is gone is not-found', async () => {
    const { run } = setup()
    expect(await run(draft({ isNew: false }))).toEqual({ ok: false, error: 'not-found' })
  })

  it('never saves what someone else typed before you signed in on their phone', async () => {
    const { expenses, run } = setup()
    expect(await run(draft(), 'partner')).toEqual({ ok: false, error: 'signed-out' })
    expect(await expenses.list()).toEqual([])
    expect((await run(draft(), 'me')).ok).toBe(true)
  })

  it('splits by who covers what, whichever of you paid', async () => {
    const { expenses, run } = setup()
    const deonCovers65 = { personId: 'me', percent: 65 }
    const mortgage = draft({
      amountCents: 200_000,
      paidBy: 'me',
      splitMode: 'percent',
      percentSplit: deonCovers65,
    })
    expect(await run(mortgage)).toMatchObject({
      ok: true,
      value: { otherOwesCents: 70_000, otherOwesPercent: 35 },
    })
    // Ash turns out to have paid: Deon still covers 65%, so now he owes it.
    await run({ ...mortgage, isNew: false, paidBy: 'partner' })
    expect(await expenses.findById('e1')).toMatchObject({
      otherOwesCents: 130_000,
      otherOwesPercent: 65,
    })
    // The same split, told from Ash's side.
    await run({ ...mortgage, isNew: false, percentSplit: { personId: 'partner', percent: 35 } })
    expect((await expenses.findById('e1'))?.otherOwesCents).toBe(70_000)
  })

  it('works out a new amount from the percentage, and forgets it for another split', async () => {
    const { expenses, run } = setup()
    const byPercent = draft({
      paidBy: 'me',
      splitMode: 'percent',
      percentSplit: { personId: 'me', percent: 65 },
    })
    await run(byPercent)
    await run({ ...byPercent, isNew: false, amountCents: 9999 })
    expect(await expenses.findById('e1')).toMatchObject({
      otherOwesCents: 3499,
      otherOwesPercent: 35,
    })
    await run({ ...byPercent, isNew: false, splitMode: 'all-theirs' })
    expect(await expenses.findById('e1')).toMatchObject({
      otherOwesCents: 4201,
      otherOwesPercent: null,
    })
  })

  it('records something paid for you as owed in full', async () => {
    const { run } = setup()
    const wallet = draft({ description: 'Wallet', amountCents: 7000, splitMode: 'all-theirs' })
    expect(await run(wallet)).toMatchObject({
      ok: true,
      value: { paidBy: 'partner', otherOwesCents: 7000, otherOwesPercent: null },
    })
  })

  it.each([
    ['no split', null],
    ['someone outside the household', { personId: 'stranger', percent: 50 }],
    ['more than 100%', { personId: 'me', percent: 101 }],
    ['less than 0%', { personId: 'me', percent: -1 }],
    ['three decimals', { personId: 'me', percent: 33.333 }],
    ['not a number', { personId: 'me', percent: Number.NaN }],
  ])('refuses a percentage split with %s', async (_, percentSplit) => {
    const { expenses, run } = setup()
    expect(await run(draft({ splitMode: 'percent', percentSplit }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await expenses.list()).toEqual([])
  })

  it('edits the split', async () => {
    const { expenses, run } = setup()
    await run(draft())
    await run(draft({ isNew: false, splitMode: 'custom', customCents: 1000 }))
    expect((await expenses.findById('e1'))?.otherOwesCents).toBe(1000)
  })

  it('keeps an itemised bill as it is when only its name, day or note changes', async () => {
    const { expenses, run } = setup([dinner])
    const edit = draft({
      id: 'dinner',
      isNew: false,
      paidBy: 'me',
      splitMode: 'items',
      description: 'Jumbo East',
    })
    expect((await run({ ...edit, amountCents: 1 })).ok).toBe(true)
    expect(await expenses.findById('dinner')).toEqual({
      ...dinner,
      sortedBy: 'person',
      spentOn: '2026-12-10',
      description: 'Jumbo East',
      categoryId: 'groceries',
    })
  })

  it('keeps who had what when the other person turns out to have paid', async () => {
    const { expenses, run } = setup([dinner])
    await run(draft({ id: 'dinner', isNew: false, paidBy: 'partner', splitMode: 'items' }))
    const saved = await expenses.findById('dinner')
    expect(saved).toMatchObject({ amountCents: 3960, otherOwesCents: 3960 - 2530 })
    expect(saved?.items.map(({ forWhom }) => forWhom)).toEqual(['other', 'payer', 'both'])
  })

  it('replaces the items with a plain split when asked to, and has no items to keep otherwise', async () => {
    const { expenses, run } = setup([dinner])
    await run(draft({ id: 'dinner', isNew: false, paidBy: 'me', amountCents: 5000 }))
    expect(await expenses.findById('dinner')).toMatchObject({
      amountCents: 5000,
      otherOwesCents: 2500,
      servicePercent: null,
      items: [],
    })
    const keep = draft({ id: 'dinner', isNew: false, splitMode: 'items' })
    expect(await run(keep)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await run({ ...keep, id: 'e2', isNew: true })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  describe('a category deleted since', () => {
    const setupDeleted = async () => {
      const categories = createMemoryCategoryRepository('me', [
        testCategory({ id: 'groceries' }),
        testCategory({ id: 'dining' }),
        testCategory({ id: 'ramen', parentId: 'dining' }),
      ])
      const expenses = createMemorySharedExpenseRepository()
      const now = () => new Date(2026, 11, 12)
      const run = saveSharedExpense({
        people,
        expenses,
        categories,
        sharedRules: createMemorySharedRuleRepository(),
        now,
      })
      const remove = deleteCategory({
        categories,
        expenses,
        sharedRules: createMemorySharedRuleRepository(),
      })
      return { expenses, run, remove }
    }

    it('files a bill typed before that in the big one', async () => {
      const { run, remove } = await setupDeleted()
      await remove('ramen')
      const late = draft({ categoryId: 'ramen' })
      expect(await run(late)).toMatchObject({ ok: true, value: { categoryId: 'dining' } })
    })

    it('saves an edit of something else, from a form opened before that', async () => {
      const { run, remove } = await setupDeleted()
      await run(draft({ categoryId: 'ramen' }))
      const opened = [versionOfDraft(draft({ categoryId: 'ramen' }), null)]
      await remove('ramen')
      const edit = draft({ isNew: false, categoryId: 'ramen', amountCents: 5000 })
      expect(await run(edit, 'me', opened)).toMatchObject({
        ok: true,
        value: { categoryId: 'dining', amountCents: 5000 },
      })
    })

    it('leaves a bill of a deleted big one to be sorted', async () => {
      const { run, remove } = await setupDeleted()
      await remove('groceries')
      expect(await run(draft())).toMatchObject({ ok: true, value: { categoryId: null } })
    })

    it('refuses one that never was', async () => {
      const { run } = await setupDeleted()
      expect(await run(draft({ categoryId: 'nowhere' }))).toEqual({
        ok: false,
        error: 'invalid-input',
      })
    })
  })

  describe('a bill paid overseas', () => {
    const yen = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true } as const

    it('keeps what was paid next to what it comes to, which the balance is made of', async () => {
      const { run } = setup()
      expect(await run(draft({ amountCents: 2560, overseas: yen }))).toMatchObject({
        value: { amountCents: 2560, otherOwesCents: 1280, overseas: yen },
      })
    })

    it('refuses an estimate that is not what its rate makes of it', async () => {
      const { run } = setup()
      const invalid = { ok: false, error: 'invalid-input' }
      expect(await run(draft({ amountCents: 2561, overseas: yen }))).toEqual(invalid)
      expect(await run(draft({ amountCents: 2560, overseas: { ...yen, rate: null } }))).toEqual(
        invalid,
      )
    })

    it('works the percentage out again when the card amount is typed later', async () => {
      const { run } = setup()
      const split = { splitMode: 'percent', percentSplit: { personId: 'me', percent: 35 } } as const
      await run(draft({ amountCents: 2560, overseas: yen, ...split }))
      const card = { ...yen, isEstimate: false }
      const edit = draft({ isNew: false, amountCents: 2612, overseas: card, ...split })
      expect(await run(edit)).toMatchObject({
        value: { amountCents: 2612, otherOwesCents: 914, otherOwesPercent: 35, overseas: card },
      })
    })
  })

  describe('a bill that is sorted by itself', () => {
    const sorted = testBill('ntuc', {
      description: 'NTUC weekly',
      categoryId: 'transport',
      sortedBy: 'auto',
    })
    const edit = (change: Partial<SharedExpenseDraft>) =>
      draft({ id: 'ntuc', isNew: false, description: 'NTUC weekly', ...change })
    const opened = [versionOf(sorted)]

    it('waits for it when it is new and has no category', async () => {
      const { run } = setup()
      expect(await run(draft({ categoryId: null }))).toMatchObject({
        value: { categoryId: null, sortedBy: null, isToSort: true },
      })
      expect(await run(draft({ id: 'filed' }))).toMatchObject({
        value: { categoryId: 'groceries', sortedBy: 'person', isToSort: false },
      })
    })

    it('remembers another category for both of you', async () => {
      const { run, sharedRules } = setup([sorted])
      expect(await run(edit({ categoryId: 'groceries' }), 'me', opened)).toMatchObject({
        value: { categoryId: 'groceries', sortedBy: 'person' },
      })
      expect(sharedRules.list()).toEqual([{ match: 'ntuc weekly', categoryId: 'groceries' }])
    })

    it('remembers nothing when the category was cleared, kept, or a person’s', async () => {
      const { run, sharedRules } = setup([
        sorted,
        testBill('mine', { categoryId: 'transport', sortedBy: 'person' }),
      ])
      await run(edit({ id: 'mine', categoryId: 'groceries' }))
      await run(edit({ categoryId: 'transport', amountCents: 999 }), 'me', opened)
      expect(await run(edit({ categoryId: null, amountCents: 999 }), 'me', opened)).toMatchObject({
        value: { categoryId: null, sortedBy: 'person', isToSort: false },
      })
      expect(sharedRules.list()).toEqual([])
    })

    it('remembers nothing for a description without words', async () => {
      const { run, sharedRules } = setup([{ ...sorted, description: '42' }])
      await run(edit({ description: '42', categoryId: 'groceries' }), 'me', opened)
      expect(sharedRules.list()).toEqual([])
    })

    it('keeps the category that the sorting fills in while another change is saved', async () => {
      const waiting = { ...sorted, categoryId: null, sortedBy: null, isToSort: true }
      const { run, expenses } = setup([waiting])
      const find = expenses.findById
      expenses.findById = async (id) => {
        const before = await find(id)
        await expenses.save(sorted)
        return before
      }
      await run(edit({ categoryId: null, amountCents: 777 }), 'me', [versionOf(waiting)])
      expect(await find('ntuc')).toMatchObject({
        amountCents: 777,
        categoryId: 'transport',
        sortedBy: 'auto',
      })
    })
  })

  it('refuses a private category, a payer outside the household and a zero amount', async () => {
    const { run } = setup()
    expect(await run(draft({ categoryId: 'food' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ paidBy: 'stranger' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ amountCents: 0 }))).toEqual({ ok: false, error: 'invalid-input' })
  })
})

describe('deleteSharedExpense', () => {
  it('removes a bill once', async () => {
    const { expenses, run } = setup()
    await run(draft())
    const { friendBills } = testFriendRepositories()
    const scans = createMemoryScanRepository([], { expenses, friendBills })
    const remove = deleteSharedExpense({ expenses, scans })
    expect(await remove('e1')).toEqual({ ok: true, value: null })
    expect(await remove('e1')).toEqual({ ok: false, error: 'not-found' })
  })
})
