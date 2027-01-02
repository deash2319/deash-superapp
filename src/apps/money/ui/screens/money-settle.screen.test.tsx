import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MoneyStore } from '../components/money-store.component'
import { createMockMoneyContainer, type MoneyServerActions } from '../../server/money.container'
import { groupName, MoneySettleScreen, owedWords } from './money-settle.screen'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useRouter: () => ({ push }),
}))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderSettle = (
  start: 'sample' | 'empty' = 'sample',
  change: Partial<MoneyServerActions> = {},
) => {
  const app = createMockMoneyContainer(start, today)
  const getOverview = ({ month }: { month: string }) => app.getOverview({ month, today })
  render(
    <MoneyStore start="sample" today={today} actions={{ ...app, getOverview, ...change }}>
      <MoneySettleScreen />
    </MoneyStore>,
  )
  return app
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

describe('MoneySettleScreen', () => {
  it('lists every open bill by how it was split, and settles them', async () => {
    const user = userEvent.setup()
    renderSettle()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Settle with Ash' }),
    ).toBeInTheDocument()
    const half = within(screen.getByRole('region', { name: '50/50' }))
    expect(half.getByRole('heading')).toHaveTextContent('50/50 5 bills $2,140.00')
    expect(half.getByRole('button', { name: /^Burnt Ends/ })).toHaveTextContent('you owe $155.00')
    expect(half.getByRole('button', { name: /^Mortgage/ })).toHaveTextContent('Ash owes $600.00')
    expect(screen.queryByRole('region', { name: 'Adjustments' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Settle up $410.00' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settle up' })
    await user.click(within(sheet).getByRole('button', { name: 'Mark as settled' }))
    expect(push).toHaveBeenCalledWith('/money/record')
    expect(await screen.findByText(/There is nothing to settle/)).toBeInTheDocument()
  })

  it('is closed again when you come back to it after settling', async () => {
    const user = userEvent.setup()
    renderSettle()
    await user.click(await screen.findByRole('button', { name: /^Settle up/ }))
    await user.click(screen.getByRole('button', { name: /^Amount/ }))
    await user.clear(screen.getByLabelText('Amount'))
    await user.type(screen.getByLabelText('Amount'), '10')
    await user.click(screen.getByRole('button', { name: 'Save part payment' }))
    await waitFor(() => expect(push).toHaveBeenCalled())
    // The page is kept as it is, out of sight, and shown again on the next visit.
    expect(await screen.findByRole('button', { name: 'Settle up $400.00' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('opens a bill to fix its split, and waits for it to be saved before settling', async () => {
    const user = userEvent.setup()
    renderSettle('sample', { saveSharedExpense: () => new Promise(() => {}) })
    await user.click(await screen.findByRole('button', { name: /^Burnt Ends/ }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit bill' }))
    await user.click(sheet.getByRole('button', { name: '35/65' }))
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('1 bill not saved yet. You can settle once it is in.')).toBeVisible()
    expect(screen.getByRole('button', { name: /^Settle up/ })).toBeDisabled()
  })

  it('shows part payments as an adjustment, and bills with no category as a reminder', async () => {
    const app = createMockMoneyContainer('empty', today)
    await app.saveSharedExpense({
      id: 'a',
      isNew: true,
      spentOn: '2026-12-10',
      description: 'Lunch',
      amountCents: 2000,
      categoryId: null,
      paidBy: 'mock-me',
      splitMode: 'half',
      customCents: 0,
      percentSplit: null,
      note: null,
    })
    const part = { id: 'p', amountCents: 400, balanceCents: 1000, settles: [], note: null }
    await app.settleUp({ ...part, settledOn: '2026-12-11' })
    renderSettle('empty', { getOverview: ({ month }) => app.getOverview({ month, today }) })
    const adjustments = await screen.findByRole('region', { name: 'Adjustments' })
    expect(adjustments).toHaveTextContent('−$4.00')
    expect(screen.getByText(/^Needs sorting: 1 bill/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Settle up $6.00' })).toBeInTheDocument()
  })

  it('says when there is nothing to settle', async () => {
    renderSettle('empty')
    expect(
      await screen.findByText('There is nothing to settle. You and Ash are even.'),
    ).toBeInTheDocument()
  })
})

describe('groupName', () => {
  it('names a group by its split, from your side', () => {
    const name = (kind: 'percent' | 'exact' | 'items', myPercent: number | null) =>
      groupName({ kind, myPercent }, 'Ash')
    expect(name('percent', 50)).toBe('50/50')
    expect(name('percent', 65)).toBe('You 65 / Ash 35')
    expect(name('exact', null)).toBe('Exact amounts')
    expect(name('items', null)).toBe('By item')
  })
})

describe('owedWords', () => {
  it('says who owes what', () => {
    expect(owedWords(2100, 'Ash')).toBe('Ash owes $21.00')
    expect(owedWords(-580, 'Ash')).toBe('you owe $5.80')
    expect(owedWords(0, 'Ash')).toBe('nothing owed')
  })
})
