import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer, type MoneyContainer } from '../../server/money.container'
import { MoneySettleSheet } from './money-settle-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderSheet = async (app: MoneyContainer = createMockMoneyContainer('sample', today)) => {
  const onSettled = vi.fn()
  const look = () => app.getOverview({ month: '2026-12', today })
  render(
    <MoneyStore start="sample" today={today} actions={{ ...app, getOverview: look }}>
      <MoneySettleSheet isOpen onClose={vi.fn()} onSettled={onSettled} />
    </MoneyStore>,
  )
  const sheet = within(await screen.findByRole('dialog', { name: 'Settle up' }))
  return { app, look, onSettled, sheet }
}

beforeEach(() => vi.clearAllMocks())

describe('MoneySettleSheet', () => {
  it('settles everything in one tap, and offers Undo', async () => {
    const user = userEvent.setup()
    const { look, onSettled, sheet } = await renderSheet()
    expect(sheet.getByText('$410.00')).toBeInTheDocument()
    expect(sheet.getByRole('status')).toHaveTextContent('Ash pays you, for 5 bills')
    expect(sheet.getByRole('button', { name: 'Amount All of it' })).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: 'Date Today' })).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Mark as settled' }))
    expect(onSettled).toHaveBeenCalledOnce()
    expect(await look()).toMatchObject({ balanceCents: 0, review: { openIds: [] } })

    const [message, options] = vi.mocked(toast).mock.calls[0] ?? []
    expect(message).toBe('Marked as settled')
    const undo = (options?.action as { onClick: () => void } | undefined)?.onClick
    await act(async () => undo?.())
    expect(await look()).toMatchObject({ balanceCents: 41_000 })
    expect((await look()).review.openIds).toHaveLength(5)
  })

  it('takes a part, which settles no bill, and another day', async () => {
    const user = userEvent.setup()
    const { look, sheet } = await renderSheet()
    const amount = sheet.getByLabelText('Amount')
    await user.click(sheet.getByRole('button', { name: /^Amount/ }))
    await user.clear(amount)
    await user.type(amount, '100')
    expect(sheet.getByRole('status')).toHaveTextContent(
      'It is part of $410.00, so it settles no bill yet.',
    )
    await user.click(sheet.getByRole('button', { name: /^Date/ }))
    await user.clear(sheet.getByLabelText('Date'))
    await user.type(sheet.getByLabelText('Date'), '2026-12-18')
    await user.click(sheet.getByRole('button', { name: 'Save part payment' }))
    const { balanceCents, paidBack, review } = await look()
    expect(balanceCents).toBe(31_000)
    expect(review).toMatchObject({ adjustmentCents: -10_000 })
    expect(review.openIds).toHaveLength(5)
    expect(paidBack[0]).toMatchObject({
      settlement: { amountCents: 10_000, settledOn: '2026-12-18' },
      bills: [],
    })
  })

  it('refuses nothing and more than is owed', async () => {
    const user = userEvent.setup()
    const { onSettled, sheet } = await renderSheet()
    await user.click(sheet.getByRole('button', { name: /^Amount/ }))
    const amount = sheet.getByLabelText('Amount')
    for (const wrong of ['500', '0', 'abc']) {
      await user.clear(amount)
      await user.type(amount, wrong)
      await user.click(sheet.getByRole('button', { name: 'Mark as settled' }))
      expect(sheet.getByRole('alert')).toHaveTextContent('Enter an amount from $0.01 to $410.00.')
    }
    expect(onSettled).not.toHaveBeenCalled()
  })

  it('records nothing when a bill changed meanwhile, and shows the new amount', async () => {
    const user = userEvent.setup()
    const { app, look, onSettled, sheet } = await renderSheet()
    const [bill] = (await look()).us.expenses
    await app.deleteSharedExpense(bill?.id ?? '')
    await user.click(sheet.getByRole('button', { name: 'Mark as settled' }))
    expect(toast.error).toHaveBeenCalledWith(
      'That changed since you opened it. Check it, then try again.',
    )
    expect(onSettled).not.toHaveBeenCalled()
    expect(await sheet.findByText('Ash pays you, for 4 bills')).toBeInTheDocument()
  })

  it('settles bills that cancel out', async () => {
    const user = userEvent.setup()
    const app = createMockMoneyContainer('empty', today)
    const bill = {
      isNew: true,
      spentOn: '2026-12-10',
      description: 'Lunch',
      amountCents: 2000,
      overseas: null,
      categoryId: null,
      splitMode: 'half' as const,
      customCents: 0,
      percentSplit: null,
      note: null,
    }
    await app.saveSharedExpense({ ...bill, id: 'a', paidBy: 'mock-me' })
    await app.saveSharedExpense({ ...bill, id: 'b', paidBy: 'mock-partner' })
    const { look, sheet } = await renderSheet(app)
    expect(sheet.getByRole('status')).toHaveTextContent('Your 2 bills cancel out')
    expect(sheet.queryByLabelText('Amount')).not.toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Mark as settled' }))
    expect((await look()).review.openIds).toEqual([])
  })
})
