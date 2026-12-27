import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { createMockMoneyContainer, createMoneyMocks } from '../../server/money.container'
import { MoneyExpenseSheet, type ExpenseSheetTarget } from './money-expense-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const mocks = createMoneyMocks(today)
const burntEnds = mocks.expenses.find(({ description }) => description === 'Burnt Ends')

const renderSheet = (target: ExpenseSheetTarget) => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyExpenseSheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return onClose
}

describe('MoneyExpenseSheet', () => {
  it('adds a shared bill split in half', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add shared expense' })
    expect(within(sheet).getByText('You and Ash both see this.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('What was it'), 'IKEA')
    await user.type(within(sheet).getByLabelText('Amount'), '240')
    await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
    expect(toast).toHaveBeenCalledWith('Saved to Us')
    expect(onClose).toHaveBeenCalled()
  })

  it('takes a set amount, and refuses one above the total', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add shared expense' })
    await user.type(within(sheet).getByLabelText('What was it'), 'Concert tickets')
    await user.type(within(sheet).getByLabelText('Amount'), '300')
    expect(within(sheet).queryByLabelText('What the other person owes')).not.toBeInTheDocument()
    await user.selectOptions(within(sheet).getByLabelText(/^Split/), 'Ash owes a set amount')
    const owes = within(sheet).getByLabelText('What the other person owes')
    await user.type(owes, '400')
    await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'The set amount has to be between $0 and the total.',
    )
    await user.clear(owes)
    await user.type(owes, '120')
    await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
    expect(onClose).toHaveBeenCalled()
  })

  describe('on an itemised bill', () => {
    const itemised = burntEnds && {
      ...burntEnds,
      servicePercent: 10,
      gstPercent: 9,
      items: [
        { id: 'i1', name: 'Rib', amountCents: 20_000, forWhom: 'both' as const, position: 0 },
        { id: 'i2', name: 'Wine', amountCents: 5_000, forWhom: 'other' as const, position: 1 },
      ],
    }

    const openItemised = async () => {
      const app = createMockMoneyContainer('sample', today)
      const save = vi.spyOn(app, 'saveSharedExpense').mockResolvedValue({
        ok: true,
        value: itemised as SharedExpense,
      })
      const actions = {
        ...app,
        getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
      }
      render(
        <MoneyStore start="sample" today={today} actions={actions}>
          <MoneyExpenseSheet target={itemised as SharedExpense} onClose={vi.fn()} />
        </MoneyStore>,
      )
      return { save, sheet: await screen.findByRole('dialog', { name: 'Edit shared expense' }) }
    }

    it('keeps the items when only the name changes', async () => {
      const user = userEvent.setup()
      const { save, sheet } = await openItemised()
      expect(within(sheet).getByText(/Split by 2 items: \$310.00 in all/)).toBeInTheDocument()
      expect(within(sheet).queryByLabelText('Amount')).not.toBeInTheDocument()
      await user.type(within(sheet).getByLabelText('What was it'), ' again')
      await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Burnt Ends again', splitMode: 'items' }),
      )
    })

    it('says the items go before it lets the amount change', async () => {
      const user = userEvent.setup()
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      const { save, sheet } = await openItemised()
      const change = within(sheet).getByRole('button', { name: 'Change the amount or split' })
      await user.click(change)
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('removes its 2 items'))
      expect(within(sheet).queryByLabelText('Amount')).not.toBeInTheDocument()

      confirm.mockReturnValue(true)
      await user.click(change)
      await user.clear(within(sheet).getByLabelText('Amount'))
      await user.type(within(sheet).getByLabelText('Amount'), '200')
      await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ amountCents: 20_000, splitMode: 'half' }),
      )
    })
  })

  it('opens a bill filled in and deletes it once confirmed', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onClose = renderSheet(burntEnds ?? null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit shared expense' })
    expect(within(sheet).getByLabelText('What was it')).toHaveValue('Burnt Ends')
    expect(within(sheet).getByLabelText(/^Paid by/)).toHaveValue('mock-partner')
    expect(within(sheet).getByLabelText(/^Split/)).toHaveValue('half')
    await user.click(within(sheet).getByRole('button', { name: 'Delete shared expense' }))
    expect(toast).toHaveBeenCalledWith('Deleted')
    expect(onClose).toHaveBeenCalled()
  })
})
