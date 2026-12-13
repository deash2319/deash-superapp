import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyCategorySheet, type CategorySheetTarget } from './money-category-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const categories = createMoneyMocks(today).categories
const food = categories.find(({ id }) => id === 'mock-mine-food')
const dining = categories.find(({ id }) => id === 'mock-us-dining')

const renderSheet = (target: CategorySheetTarget) => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyCategorySheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return onClose
}

describe('MoneyCategorySheet', () => {
  it('adds a category to Mine', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet({ category: null, scope: 'mine' })
    const sheet = await screen.findByRole('dialog', { name: 'New category' })
    expect(within(sheet).getByText('Only you see it, in Mine.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Name'), 'Pets')
    await user.type(within(sheet).getByLabelText('Monthly budget (optional)'), '80')
    await user.click(within(sheet).getByRole('button', { name: 'Save category' }))
    expect(toast).toHaveBeenCalledWith('Saved')
    expect(onClose).toHaveBeenCalled()
  })

  it('says a shared category is seen by both', async () => {
    renderSheet(dining ? { category: dining } : null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    expect(within(sheet).getByText('Shared: you both see it in Us.')).toBeInTheDocument()
  })

  it('opens a category with its budget, and checks the budget', async () => {
    const user = userEvent.setup()
    renderSheet(food ? { category: food } : null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    const budget = within(sheet).getByLabelText('Monthly budget (optional)')
    expect(budget).toHaveValue('400.00')
    await user.clear(budget)
    await user.type(budget, 'lots')
    await user.click(within(sheet).getByRole('button', { name: 'Save category' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('The budget should be an amount.')
  })

  it('deletes a category once confirmed', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onClose = renderSheet(food ? { category: food } : null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    await user.click(within(sheet).getByRole('button', { name: 'Delete category' }))
    expect(confirm).toHaveBeenCalledWith('Delete Food? Its charges stay, uncategorised.')
    expect(toast).toHaveBeenCalledWith('Deleted')
    expect(onClose).toHaveBeenCalled()
  })
})
