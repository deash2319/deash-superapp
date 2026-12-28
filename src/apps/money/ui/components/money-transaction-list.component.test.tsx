import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { MoneyTransaction } from '../../domain/money-transaction.entity'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyStore } from './money-store.component'
import { MoneyTransactionList, signedAmount } from './money-transaction-list.component'

const today = new Date(2026, 11, 20, 12)
const charges = createMoneyMocks(today).transactions.filter(
  ({ ownerId, spentOn }) => ownerId === 'mock-me' && spentOn.startsWith('2026-12'),
)
const find = (description: string) =>
  charges.find((charge) => charge.description === description) as MoneyTransaction

const renderList = (transactions: readonly MoneyTransaction[], onOpen = vi.fn()) => {
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyTransactionList transactions={transactions} onOpen={onOpen} />
    </MoneyStore>,
  )
  return onOpen
}

describe('MoneyTransactionList', () => {
  it('shows each charge with its day and category, and opens one when tapped', async () => {
    const user = userEvent.setup()
    const onOpen = renderList([find('Din Tai Fung'), find('FairPrice Xtra'), find('Salary')])
    expect(await screen.findByRole('button', { name: /^Din Tai Fung/ })).toHaveTextContent(
      'Din Tai Fung6 Dec · Food$96.00',
    )
    expect(screen.getByRole('button', { name: /^FairPrice Xtra/ })).toHaveTextContent(
      '8 Dec · needs a category',
    )
    expect(screen.getByRole('button', { name: /^Salary/ })).toHaveTextContent(
      '1 Dec · Money in+$5,200.00',
    )
    await user.click(screen.getByRole('button', { name: /^FairPrice Xtra/ }))
    expect(onOpen).toHaveBeenCalledWith(find('FairPrice Xtra'))
  })

  it('says when the month has no charges', async () => {
    renderList([])
    expect(await screen.findByText('Nothing added this month yet.')).toBeInTheDocument()
  })
})

describe('signedAmount', () => {
  it('puts a plus on money coming in', () => {
    expect(signedAmount(find('Din Tai Fung'))).toBe('$96.00')
    expect(signedAmount({ ...find('Din Tai Fung'), kind: 'refund' })).toBe('+$96.00')
  })
})
