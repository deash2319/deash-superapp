import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { FriendBill } from '../../domain/money-friend.entity'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyFriendBillCard, paidLine } from './money-friend-bill-card.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)
const [hotpot, tickets] = createMoneyMocks(today).friendBills as [FriendBill, FriendBill]

const renderCard = (bill: FriendBill) => {
  const onEdit = vi.fn()
  const onPay = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyFriendBillCard bill={bill} onEdit={onEdit} onPay={onPay} />
    </MoneyStore>,
  )
  return { onEdit, onPay }
}

describe('MoneyFriendBillCard', () => {
  it('shows who owes what and what is still to come', async () => {
    const user = userEvent.setup()
    const { onEdit, onPay } = renderCard(hotpot)
    expect(await screen.findByText('8 Dec · $90.00 to you')).toBeInTheDocument()
    const robin = screen.getByRole('button', { name: /^Robin/ })
    expect(robin).toHaveTextContent('Paid $10.00 of $30.00$20.00 left')
    expect(screen.getByRole('button', { name: /^Kit/ })).toHaveTextContent('Paid all $30.00')
    expect(screen.getByText('$50.00 still to come')).toBeInTheDocument()
    await user.click(robin)
    expect(onPay).toHaveBeenCalledWith({ billId: hotpot.id, shareId: 'mock-friend-1' })
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(onEdit).toHaveBeenCalledWith(hotpot)
  })

  it('says when the money goes to Ash, and when nobody is on it', async () => {
    renderCard({ ...tickets, people: [] })
    expect(await screen.findByText('5 Dec · $0.00 to Ash')).toBeInTheDocument()
    expect(screen.getByText('Nobody is on this yet. Tap Edit to add them.')).toBeInTheDocument()
  })
})

describe('paidLine', () => {
  const share = { id: 'p', name: 'Robin', owesCents: 3000, position: 0 }

  it('covers nothing, part, all and too much', () => {
    expect(paidLine({ ...share, paidCents: 0 })).toBe('Has not paid $30.00')
    expect(paidLine({ ...share, paidCents: 1 })).toBe('Paid $0.01 of $30.00')
    expect(paidLine({ ...share, paidCents: 3000 })).toBe('Paid all $30.00')
    expect(paidLine({ ...share, paidCents: 5000 })).toBe('Paid $50.00, $20.00 too much')
  })
})
