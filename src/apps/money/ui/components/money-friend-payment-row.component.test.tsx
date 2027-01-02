import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { FriendBill, FriendEntry, FriendPayment } from '../../domain/money-friend.entity'
import { MoneyFriendPaymentRow } from './money-friend-payment-row.component'

const bill = { id: 'b', description: 'Hotpot', spentOn: '2026-12-08' } as FriendBill
const settled = [{ bill, share: { id: 's' }, cents: 3000 }] as FriendEntry[]
const payment = { id: 'p', amountCents: 3000, paidOn: '2026-12-10' } as FriendPayment

it('opens to the bills it settled, which can be changed, and to Undo', async () => {
  const user = userEvent.setup()
  const onOpenBill = vi.fn()
  const onUndo = vi.fn()
  render(
    <MoneyFriendPaymentRow
      payment={payment}
      settled={settled}
      title="Mei paid you"
      payerName={() => 'you'}
      isBusy={false}
      onOpenBill={onOpenBill}
      onUndo={onUndo}
    />,
  )
  const summary = screen.getByText('Mei paid you')
  expect(screen.getByText('10 Dec · 1 bill')).toBeInTheDocument()
  await user.click(summary)
  await user.click(screen.getByRole('button', { name: /^Hotpot/ }))
  expect(onOpenBill).toHaveBeenCalledWith(bill)
  await user.click(screen.getByRole('button', { name: 'Undo the payment of $30.00' }))
  expect(onUndo).toHaveBeenCalledOnce()
})
