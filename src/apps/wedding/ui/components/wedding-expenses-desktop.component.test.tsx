import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingExpenseFormScreen } from '../screens/wedding-expense-form.screen'
import { WeddingExpensesScreen } from '../screens/wedding-expenses.screen'
import { WeddingStore } from './wedding-store.component'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

const renderExpenses = async (ui = <WeddingExpensesScreen />) => {
  render(<WeddingStore start="sample">{ui}</WeddingStore>)
  await screen.findByRole('heading', { name: 'Expenses', level: 1 })
}
const payments = () => screen.getByRole('table', { name: 'Payments' })

it('shows the totals, the due-soon notice and every payment in a table', async () => {
  await renderExpenses()
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByLabelText('Money totals')).toHaveTextContent(/paid.*still to pay/)
  expect(screen.getByRole('status')).toHaveTextContent('Photographer deposit')
  expect(
    within(payments())
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent),
  ).toEqual(['What it is for', 'Category', 'Vendor', 'Amount', 'Status'])
  fireEvent.click(screen.getByRole('button', { name: 'Flowers' }))
  expect(within(payments()).getAllByRole('row')).toHaveLength(3)
})

it('opens the form beside the list', async () => {
  await renderExpenses()
  fireEvent.click(within(payments()).getByRole('button', { name: 'Venue deposit' }))
  const form = screen.getByRole('region', { name: 'Edit payment' })
  expect(within(form).getByLabelText('What it is for')).toHaveValue('Venue deposit')
  expect(payments()).toBeInTheDocument()
  expect(within(form).getByRole('heading', { name: 'Edit payment' })).toHaveFocus()
})

it('saving updates the row and closes the panel', async () => {
  await renderExpenses()
  fireEvent.click(within(payments()).getByRole('button', { name: 'Venue deposit' }))
  const form = screen.getByRole('region', { name: 'Edit payment' })
  fireEvent.change(within(form).getByLabelText('What it is for'), {
    target: { value: 'Hall deposit' },
  })
  fireEvent.click(within(form).getByRole('button', { name: 'Save payment' }))
  await vi.waitFor(() =>
    expect(screen.queryByRole('region', { name: 'Edit payment' })).not.toBeInTheDocument(),
  )
  expect(within(payments()).getByRole('button', { name: 'Hall deposit' })).toHaveFocus()
  expect(router.push).not.toHaveBeenCalled()
})

it('/wedding/expenses/<id> opens the list with that payment open', async () => {
  await renderExpenses(<WeddingExpenseFormScreen expenseId="expense-1" />)
  expect(screen.getByRole('region', { name: 'Edit payment' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(router.replace).toHaveBeenCalledWith('/wedding/expenses')
})

it('adds a payment from the panel', async () => {
  await renderExpenses()
  fireEvent.click(screen.getByRole('button', { name: '+ Add expense' }))
  expect(screen.getByRole('region', { name: 'Add expense' })).toBeInTheDocument()
})
