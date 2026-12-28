import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { WeddingStore, type WeddingStart } from '../components/wedding-store.component'
import { budgetLine, WeddingExpensesScreen } from './wedding-expenses.screen'

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

const renderExpenses = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingExpensesScreen />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { name: 'Expenses', level: 1 })
}

const rows = () =>
  within(screen.getByRole('list', { name: 'Payments' }))
    .getAllByRole('link')
    .map((row) => row.textContent)

it('says what the budget line reads', () => {
  expect(budgetLine(800_000, 252_000)).toBe('of $8,000 budget · $2,520 left')
  expect(budgetLine(800_000, -33_000)).toBe('of $8,000 budget · $330 over')
  expect(budgetLine(null, null)).toBe('No budget set yet')
})

it('shows what is spent against the budget and what is due soon', async () => {
  await renderExpenses()
  expect(screen.getByRole('region', { name: 'Budget' })).toHaveTextContent(
    '$4,080spentof $8,000 budget · $330 over',
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Photographer deposit, $600, is 2 days late · 1 more due soon',
  )
  expect(screen.getByRole('region', { name: 'Money totals' })).toHaveTextContent(
    'Paid$4,080Still to pay$4,250',
  )
})

it('lists payments still to pay by due date, then paid ones', async () => {
  await renderExpenses()
  expect(rows()).toEqual([
    'Photographer depositPhoto$6002 days late',
    'Venue balanceVenue$2,000Due in 9 days',
    'Catering depositFood$1,000Due in 40 days',
    'Flowers balanceFlowers$450Due in 100 days',
    'Church donationChurch$200Due in 120 days',
    'Invitations printingOther$180Paid',
    'Dress fittingAttire$900Paid',
    'Wedding ringsRings$1,200Paid',
    'Flowers depositFlowers$300Paid',
    'Venue depositVenue$1,500Paid',
  ])
  expect(screen.getByRole('link', { name: /Venue balance/ })).toHaveAttribute(
    'href',
    '/wedding/expenses/expense-2',
  )
})

it('filters by category', async () => {
  await renderExpenses()
  fireEvent.click(screen.getByRole('button', { name: 'Venue' }))
  expect(screen.getByRole('button', { name: 'Venue' })).toHaveAttribute('aria-pressed', 'true')
  expect(rows()).toEqual(['Venue balanceVenue$2,000Due in 9 days', 'Venue depositVenue$1,500Paid'])
  fireEvent.click(screen.getByRole('button', { name: 'Other' }))
  expect(rows()).toEqual(['Invitations printingOther$180Paid'])
})

it('starts with nothing spent', async () => {
  await renderExpenses('empty')
  expect(screen.getByText('Nothing spent yet')).toBeInTheDocument()
  expect(screen.getByText('No budget set yet')).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
