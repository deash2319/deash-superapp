import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer } from '../../server/money.container'
import {
  MoneyFriendPaymentSheet,
  type FriendPaymentTarget,
} from './money-friend-payment-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const robin = { billId: 'mock-friends-hotpot', shareId: 'mock-friend-1' }

const openSheet = async (target: FriendPaymentTarget = robin) => {
  const app = createMockMoneyContainer('sample', today)
  const record = vi.spyOn(app, 'recordFriendPayment')
  const onClose = vi.fn()
  const actions = {
    ...app,
    getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
  }
  render(
    <MoneyStore start="sample" today={today} actions={actions}>
      <MoneyFriendPaymentSheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return { app, record, onClose, sheet: within(await screen.findByRole('dialog')) }
}

describe('MoneyFriendPaymentSheet', () => {
  it('marks a friend as paid in one tap', async () => {
    const user = userEvent.setup()
    const { record, onClose, sheet } = await openSheet()
    expect(sheet.getByRole('heading', { name: 'Robin' })).toBeInTheDocument()
    expect(sheet.getByText('Owes you $30.00 for Hotpot dinner.')).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Paid all $30.00' }))
    expect(record).toHaveBeenCalledExactlyOnceWith({
      ...robin,
      paidCents: 3000,
      wasPaidCents: 1000,
    })
    expect(toast).toHaveBeenCalledWith('Robin has paid it all')
    expect(onClose).toHaveBeenCalled()
  })

  it('takes a part payment as the total so far, and checks it is an amount', async () => {
    const user = userEvent.setup()
    const { record, sheet } = await openSheet()
    const paid = sheet.getByLabelText('Paid so far, in total')
    expect(paid).toHaveValue('10.00')
    await user.clear(paid)
    await user.click(sheet.getByRole('button', { name: 'Save amount' }))
    expect(sheet.getByRole('alert')).toHaveTextContent('or 0')
    expect(record).not.toHaveBeenCalled()
    await user.type(paid, '15.50')
    await user.click(sheet.getByRole('button', { name: 'Save amount' }))
    expect(record).toHaveBeenCalledWith({ ...robin, paidCents: 1550, wasPaidCents: 1000 })
  })

  it('shows a payment the other person recorded meanwhile instead of writing over it', async () => {
    const user = userEvent.setup()
    const { app, onClose, sheet } = await openSheet()
    await app.recordFriendPayment({ ...robin, paidCents: 2000, wasPaidCents: 1000 })
    await user.clear(sheet.getByLabelText('Paid so far, in total'))
    await user.type(sheet.getByLabelText('Paid so far, in total'), '15')
    await user.click(sheet.getByRole('button', { name: 'Save amount' }))
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('changed since you opened'))
    expect(await sheet.findByDisplayValue('20.00')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('names Ash when the money goes to Ash', async () => {
    const { sheet } = await openSheet({
      billId: 'mock-friends-tickets',
      shareId: 'mock-friend-4',
    })
    expect(sheet.getByText('Owes Ash $128.00 for Concert tickets.')).toBeInTheDocument()
    expect(sheet.getByLabelText('Paid so far, in total')).toHaveValue('')
  })
})
