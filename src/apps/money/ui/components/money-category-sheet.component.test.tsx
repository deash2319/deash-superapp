import { cleanup, render, screen, within } from '@testing-library/react'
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
const wedding = categories.find(({ id }) => id === 'mock-us-wedding')
const usFood = categories.find(({ id }) => id === 'mock-us-food')
const ramen = categories.find(({ id }) => id === 'mock-us-ramen')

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
    renderSheet(wedding ? { category: wedding } : null)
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
        <MoneyCategorySheet target={wedding ? { category: wedding } : null} onClose={vi.fn()} />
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
        id: 'mock-us-wedding',
        split: { personId: 'mock-me', percent: 65 },
      }),
    )
  })

  it('adds a small category, which needs an icon and has no budget of its own', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet({ category: null, scope: 'us', parentId: 'mock-us-food' })
    const sheet = within(await screen.findByRole('dialog', { name: 'New category' }))
    expect(sheet.getByLabelText('Inside')).toHaveValue('mock-us-food')
    expect(sheet.queryByLabelText('Monthly budget (optional)')).not.toBeInTheDocument()
    expect(sheet.queryByLabelText('You cover (%)')).not.toBeInTheDocument()
    await user.type(sheet.getByLabelText('Name'), 'Hotpot')
    await user.click(sheet.getByRole('button', { name: 'Save category' }))
    expect(sheet.getByRole('alert')).toHaveTextContent('Pick an icon for it.')
    await user.click(sheet.getByRole('button', { name: 'Choose an icon' }))
    await user.click(sheet.getByRole('button', { name: '🍲' }))
    await user.click(sheet.getByRole('button', { name: 'Save category' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('makes a small category a big one, which then has a budget and a split', async () => {
    const user = userEvent.setup()
    renderSheet(ramen ? { category: ramen } : null)
    const sheet = within(await screen.findByRole('dialog', { name: 'Edit category' }))
    await user.selectOptions(sheet.getByLabelText('Inside'), 'Nothing, it is a big category')
    expect(sheet.getByLabelText('Monthly budget (optional)')).toBeInTheDocument()
    expect(sheet.getByLabelText('You cover (%)')).toBeInTheDocument()
  })

  it('says where the bills of a small one go, and keeps a big one that has small ones', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderSheet(ramen ? { category: ramen } : null)
    await user.click(await screen.findByRole('button', { name: 'Delete category' }))
    expect(confirm).toHaveBeenCalledWith('Delete Ramen? Its bills move to Food.')
    cleanup()
    renderSheet(usFood ? { category: usFood } : null)
    expect(await screen.findByText(/^To delete it, first delete the small/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete category' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Inside')).not.toBeInTheDocument()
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
