import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { MoneySettleSheet } from './money-settle-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderSheet = async () => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneySettleSheet open onClose={onClose} />
    </MoneyStore>,
  )
  const sheet = await screen.findByRole('dialog', { name: 'Settle up' })
  return { onClose, sheet }
}

describe('MoneySettleSheet', () => {
  it('fills in what is owed and records it all as settled', async () => {
    const user = userEvent.setup()
    const { onClose, sheet } = await renderSheet()
    expect(within(sheet).getByText('Ash paid you back')).toBeInTheDocument()
    expect(within(sheet).getByLabelText('Amount')).toHaveValue('410.00')
    expect(within(sheet).getByLabelText('Note (optional)')).toHaveValue('PayNow')
    await user.click(within(sheet).getByRole('button', { name: 'Record payment' }))
    expect(toast).toHaveBeenCalledWith('All settled')
    expect(onClose).toHaveBeenCalled()
  })

  it('records part of it', async () => {
    const user = userEvent.setup()
    const { sheet } = await renderSheet()
    const amount = within(sheet).getByLabelText('Amount')
    await user.clear(amount)
    await user.type(amount, '100')
    await user.click(within(sheet).getByRole('button', { name: 'Record payment' }))
    expect(toast).toHaveBeenCalledWith('Payment recorded')
  })

  it('refuses more than is owed', async () => {
    const user = userEvent.setup()
    const { onClose, sheet } = await renderSheet()
    const amount = within(sheet).getByLabelText('Amount')
    await user.clear(amount)
    await user.type(amount, '500')
    await user.click(within(sheet).getByRole('button', { name: 'Record payment' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Enter an amount from $0.01 to $410.00.',
    )
    expect(onClose).not.toHaveBeenCalled()
  })
})
