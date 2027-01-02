import { describe, expect, it, vi } from 'vitest'
import { testCategory } from '../domain/money-category.fixture'
import type {
  BillSortingRepository,
  BillToSort,
  CategoryPicker,
  SortingHousehold,
} from './money-bill-sorting.repository'
import { PICK_BATCH, sortBills } from './money-sort-bills.use-case'

const home: SortingHousehold = {
  categories: [
    testCategory({ id: 'ramen', name: 'Ramen', parentId: 'food', position: 0 }),
    testCategory({ id: 'food', name: 'Food', position: 0 }),
    testCategory({ id: 'transport', name: 'Transport', position: 1 }),
  ],
  rules: [
    { match: 'ntuc', categoryId: 'food' },
    { match: 'taxi', categoryId: 'deleted-since' },
  ],
  names: ['Deon', 'Ash', 'Mei'],
}

const bill = (description: string, householdId = 'home'): BillToSort => ({
  id: description,
  householdId,
  description,
})

const setup = (waiting: BillToSort[], picks: Record<string, number | null> = {}) => {
  const pick = vi.fn<CategoryPicker>(async ({ descriptions }) => ({
    ok: true,
    value: new Map(
      descriptions.flatMap((text, index) => {
        const choice = picks[text]
        return choice === undefined ? [] : [[index, choice] as const]
      }),
    ),
  }))
  const bills = {
    take: vi.fn<BillSortingRepository['take']>(async () => waiting),
    household: vi.fn<BillSortingRepository['household']>(async () => home),
    file: vi.fn<BillSortingRepository['file']>(async () => true),
  }
  const onError = vi.fn()
  return { bills, pick, onError, run: sortBills({ bills, pick, onError }) }
}

describe('sortBills', () => {
  it('asks nothing when nothing waits', async () => {
    const { run, bills, pick } = setup([])
    expect(await run()).toEqual({ taken: 0, filed: 0, unsure: 0, failed: 0 })
    expect(bills.household).not.toHaveBeenCalled()
    expect(pick).not.toHaveBeenCalled()
  })

  it('files a bill as one of you corrected it before, without asking', async () => {
    const ntuc = bill('NTUC weekly')
    const { run, bills, pick } = setup([ntuc])
    expect(await run()).toMatchObject({ filed: 1 })
    expect(bills.file).toHaveBeenCalledExactlyOnceWith(ntuc, 'food')
    expect(pick).not.toHaveBeenCalled()
  })

  it('has the others picked from the list, in the order a person sees it', async () => {
    const [noodles, train] = [bill('Ippudo'), bill('Train')]
    const { run, bills, pick } = setup([noodles, train], { Ippudo: 1, Train: 2 })
    expect(await run()).toEqual({ taken: 2, filed: 2, unsure: 0, failed: 0 })
    expect(pick).toHaveBeenCalledExactlyOnceWith({
      descriptions: ['Ippudo', 'Train'],
      categories: ['Food', 'Food > Ramen', 'Transport'],
    })
    expect(bills.file.mock.calls).toEqual([
      [noodles, 'ramen'],
      [train, 'transport'],
    ])
  })

  it('says nobody’s name, and nothing about a bill but its description', async () => {
    const { run, pick } = setup([bill('Supper with Mei, Ash paid')])
    await run()
    const [question] = pick.mock.calls[0] ?? []
    expect(question?.descriptions).toEqual(['Supper with someone, someone paid'])
    expect(JSON.stringify(question)).not.toMatch(/home|Mei|Ash/)
  })

  it('takes names out of the categories too', async () => {
    const { run, bills, pick } = setup([bill('Train')])
    const trip = testCategory({ id: 'trip', name: 'Trip with Mei' })
    bills.household.mockResolvedValueOnce({ ...home, categories: [trip] })
    await run()
    expect(pick.mock.calls[0]?.[0].categories).toEqual(['Trip with someone'])
  })

  it('leaves a bill for a person when unsure, or when the answer is not in the list', async () => {
    const { run, bills } = setup([bill('Thing'), bill('Stuff')], { Thing: null, Stuff: 9 })
    expect(await run()).toMatchObject({ filed: 0, unsure: 2, failed: 0 })
    expect(bills.file.mock.calls.map(([, category]) => category)).toEqual([null, null])
  })

  it('leaves what got no answer to be tried again', async () => {
    const { run, bills, pick } = setup([bill('Thing')])
    expect(await run()).toMatchObject({ unsure: 0, failed: 1 })
    pick.mockResolvedValueOnce({ ok: false, error: 'failed' })
    expect(await run()).toMatchObject({ failed: 1 })
    expect(bills.file).not.toHaveBeenCalled()
  })

  it('does not use a remembered category that is gone', async () => {
    const { run, bills } = setup([bill('Taxi')], { Taxi: 2 })
    await run()
    expect(bills.file).toHaveBeenCalledExactlyOnceWith(bill('Taxi'), 'transport')
  })

  it('does not count a bill that someone filed meanwhile', async () => {
    const { run, bills } = setup([bill('Ippudo')], { Ippudo: 1 })
    bills.file.mockResolvedValueOnce(false)
    expect(await run()).toEqual({ taken: 1, filed: 0, unsure: 0, failed: 0 })
  })

  it('asks about many bills in a few questions', async () => {
    const many = Array.from({ length: PICK_BATCH + 1 }, (_, index) => bill(`Bill ${index}`))
    const { run, pick } = setup(many)
    await run()
    expect(pick.mock.calls.map(([{ descriptions }]) => descriptions.length)).toEqual([
      PICK_BATCH,
      1,
    ])
  })

  it('asks nothing for a household without categories', async () => {
    const { run, bills, pick } = setup([bill('Ippudo')])
    bills.household.mockResolvedValueOnce({ categories: [], rules: [], names: [] })
    await run()
    expect(pick).not.toHaveBeenCalled()
  })

  it('goes on with the next household when one goes wrong', async () => {
    const { run, bills, onError } = setup([bill('Train', 'broken'), bill('Ippudo')], { Ippudo: 1 })
    bills.household.mockRejectedValueOnce(new Error('no connection'))
    expect(await run()).toMatchObject({ taken: 2, filed: 1 })
    expect(onError).toHaveBeenCalledExactlyOnceWith(new Error('no connection'))
  })
})
