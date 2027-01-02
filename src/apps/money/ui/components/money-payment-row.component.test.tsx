import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneyPaymentRow } from './money-payment-row.component'

it('opens to the bills it settled, which can be changed, and to Undo', async () => {
  const user = userEvent.setup()
  const onOpen = vi.fn()
  const onUndo = vi.fn()
  render(
    <MoneyPaymentRow
      title="Mei paid you"
      amountCents={3000}
      paidOn="2026-12-10"
      settled={[{ id: 's', title: 'Hotpot', subtitle: '8 Dec', amount: '+$30.00', onOpen }]}
      isBusy={false}
      onUndo={onUndo}
    />,
  )
  expect(screen.getByText('10 Dec · 1 bill')).toBeInTheDocument()
  await user.click(screen.getByText('Mei paid you'))
  await user.click(screen.getByRole('button', { name: /^Hotpot/ }))
  expect(onOpen).toHaveBeenCalledOnce()
  await user.click(screen.getByRole('button', { name: 'Undo the payment of $30.00' }))
  expect(onUndo).toHaveBeenCalledOnce()
})

it('says when nothing had to be paid', () => {
  render(
    <MoneyPaymentRow
      title="Mei paid you"
      amountCents={0}
      paidOn="2026-12-10"
      settled={[]}
      isBusy
      onUndo={vi.fn()}
    />,
  )
  expect(screen.getByText('Settled, nothing to pay')).toBeInTheDocument()
  expect(screen.getByText('10 Dec')).toBeInTheDocument()
})
