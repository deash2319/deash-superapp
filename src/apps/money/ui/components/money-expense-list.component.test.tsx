import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BILL_QUEUE_KEY } from '../../domain/money-bill-queue.entity'
import type { MonthView } from '../../domain/money-month-view.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyExpenseList, savingLine } from './money-expense-list.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)
const bills = createMoneyMocks(today).expenses
const find = (description: string) =>
  bills.find((bill) => bill.description === description) as SharedExpense

const renderList = (expenses: readonly SharedExpense[], view: MonthView = 'day') => {
  const onOpen = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyExpenseList expenses={expenses} view={view} onOpen={onOpen} />
    </MoneyStore>,
  )
  return onOpen
}

describe('MoneyExpenseList', () => {
  it('lists bills under their day, and opens one when tapped', async () => {
    const user = userEvent.setup()
    const onOpen = renderList([find('Mortgage'), { ...find('Burnt Ends'), spentOn: '2026-12-20' }])
    const headings = await screen.findAllByRole('heading', { level: 3 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Today, 20 Dec', '1 Dec'])
    await user.click(screen.getByRole('button', { name: /^Mortgage/ }))
    expect(onOpen).toHaveBeenCalledWith(find('Mortgage'))
    expect(screen.queryByRole('list', { name: 'Spent in each category' })).not.toBeInTheDocument()
  })

  it('adds up each big category, with what needs sorting last', async () => {
    const loose = { ...find('Mortgage'), id: 'loose', description: 'Transfer', categoryId: null }
    renderList([loose, find('Sheng Siong'), find('Burnt Ends')], 'category')
    const headings = await screen.findAllByRole('heading', { level: 3 })
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Food $310.00',
      'Groceries $140.00',
      'Needs sorting $1,200.00',
    ])
  })

  it('shows a bubble for each category above the days', async () => {
    renderList([find('Mortgage'), find('Burnt Ends')], 'bubbles')
    const bubbles = within(await screen.findByRole('list', { name: 'Spent in each category' }))
    expect(bubbles.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 3, name: '1 Dec' })).toBeInTheDocument()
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
