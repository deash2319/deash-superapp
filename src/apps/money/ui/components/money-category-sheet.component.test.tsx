import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer, createMoneyMocks } from '../../server/money.container'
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

  it('sets the usual split of an Us category, one side filling in the other', async () => {
    const user = userEvent.setup()
    const app = createMockMoneyContainer('sample', today)
    const save = vi.spyOn(app, 'saveCategory')
    const actions = {
      ...app,
      getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
    }
    render(
      <MoneyStore start="sample" today={today} actions={actions}>
        <MoneyCategorySheet target={dining ? { category: dining } : null} onClose={vi.fn()} />
      </MoneyStore>,
    )
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    const mine = within(sheet).getByLabelText('You cover (%)')
    const theirs = within(sheet).getByLabelText('Ash covers (%)')
    expect(mine).toHaveValue('50')
    await user.clear(theirs)
    await user.click(within(sheet).getByRole('button', { name: 'Save category' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Each percentage has to be from 0 to 100.',
    )
    await user.type(theirs, '35')
    expect(mine).toHaveValue('65')
    await user.click(within(sheet).getByRole('button', { name: 'Save category' }))
    expect(save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: 'mock-us-dining',
        split: { personId: 'mock-me', percent: 65 },
      }),
    )
  })

  it('has no split for a category of your own', async () => {
    renderSheet(food ? { category: food } : null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit category' })
    expect(within(sheet).queryByLabelText('You cover (%)')).not.toBeInTheDocument()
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
