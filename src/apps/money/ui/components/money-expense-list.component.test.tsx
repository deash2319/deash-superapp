import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyExpenseList, savingLine } from './money-expense-list.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)
const bills = createMoneyMocks(today).expenses
const find = (description: string) =>
  bills.find((bill) => bill.description === description) as SharedExpense

const renderList = (expenses: readonly SharedExpense[], onOpen = vi.fn()) => {
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyExpenseList expenses={expenses} onOpen={onOpen} />
    </MoneyStore>,
  )
  return onOpen
}

describe('MoneyExpenseList', () => {
  it('says who paid and who owes, and opens a bill when tapped', async () => {
    const user = userEvent.setup()
    const onOpen = renderList([find('Mortgage'), find('Burnt Ends')])
    expect(await screen.findByRole('button', { name: /^Mortgage/ })).toHaveTextContent(
      'Mortgage1 Dec · Home and mortgage · You paid, Ash owes $600.00$1,200.00',
    )
    expect(screen.getByRole('button', { name: /^Burnt Ends/ })).toHaveTextContent(
      'Dining · Ash paid, you owe $155.00',
    )
    await user.click(screen.getByRole('button', { name: /^Burnt Ends/ }))
    expect(onOpen).toHaveBeenCalledWith(find('Burnt Ends'))
  })

  it('shows the percentage a bill was split by', async () => {
    renderList([{ ...find('Mortgage'), otherOwesCents: 42_000, otherOwesPercent: 35 }])
    expect(await screen.findByRole('button', { name: /^Mortgage/ })).toHaveTextContent(
      'You paid, Ash owes $420.00 (35%)',
    )
  })

  it('says when nobody owes anything on a bill', async () => {
    renderList([{ ...find('Mortgage'), otherOwesCents: 0 }])
    expect(await screen.findByRole('button', { name: /^Mortgage/ })).toHaveTextContent(
      'You paid, nothing owed',
    )
  })

  it('says when the month has nothing shared', async () => {
    renderList([])
    expect(await screen.findByText('Nothing shared this month yet.')).toBeInTheDocument()
  })
})

describe('savingLine', () => {
  it('says what a bill waits for, and nothing once it is saved', () => {
    expect(savingLine('saving', false)).toBe('Saving')
    expect(savingLine('waiting', false)).toBe('Waiting for signal')
    expect(savingLine('waiting', true)).toBe('Sign in again to save')
    expect(savingLine('refused', false)).toBe('Not saved. Try again')
    expect(savingLine('saved', false)).toBeNull()
    expect(savingLine(null, false)).toBeNull()
  })
})
