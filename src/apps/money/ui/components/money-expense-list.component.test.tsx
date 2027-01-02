import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BILL_QUEUE_KEY } from '../../domain/money-bill-queue.entity'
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

  it('points to a refused bill of another month', async () => {
    const user = userEvent.setup()
    const text = JSON.stringify([
      {
        draft: {
          id: 'taxi',
          isNew: true,
          spentOn: '2026-11-30',
          description: 'Taxi',
          amountCents: 2000,
          categoryId: null,
          paidBy: 'mock-me',
          splitMode: 'half',
          customCents: 0,
          percentSplit: null,
          note: null,
        },
        queuedAt: '2026-11-30T08:00:00.000Z',
        state: 'refused',
      },
    ])
    localStorage.setItem(BILL_QUEUE_KEY('mock-me'), text)
    renderList([])
    const row = await screen.findByRole('button', { name: /^Taxi/ })
    expect(row).toHaveTextContent('Not saved · See it in November')
    await user.click(row)
    expect(await screen.findByRole('button', { name: /^Taxi/ })).toHaveTextContent(
      'Not saved. Try again',
    )
    localStorage.clear()
  })

  it('says when the month has nothing shared', async () => {
    renderList([])
    expect(await screen.findByText('Nothing shared this month yet.')).toBeInTheDocument()
  })
})

describe('savingLine', () => {
  it('says what a bill waits for, and nothing once it is saved', () => {
    expect(savingLine('saving', null)).toBe('Saving')
    expect(savingLine('waiting', null)).toBe('Waiting for signal')
    expect(savingLine('waiting', 'sign-in')).toBe('Sign in again to save')
    expect(savingLine('waiting', 'reload')).toBe('Open Money again to save')
    expect(savingLine('refused', null)).toBe('Not saved. Try again')
    expect(savingLine('saved', null)).toBeNull()
    expect(savingLine(null, null)).toBeNull()
  })
})
