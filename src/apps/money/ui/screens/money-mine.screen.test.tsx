import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { MoneyStore } from '../components/money-store.component'
import { MoneyMineScreen } from './money-mine.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderMine = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <MoneyStore start={start} today={today}>
      <MoneyMineScreen />
    </MoneyStore>,
  )

describe('MoneyMineScreen', () => {
  it("shows the month's spending, with your share of Us, by category", async () => {
    renderMine()
    expect(await screen.findByText('$2,318')).toBeInTheDocument()
    expect(screen.getByText('Only you can see this')).toBeInTheDocument()
    expect(
      screen.getByText('Spent in December, with your share of Us · $5,200 came in'),
    ).toBeInTheDocument()
    const bars = within(screen.getByRole('list', { name: 'Spending by category' }))
    expect(bars.getByText('Food')).toBeInTheDocument()
    expect(bars.getByText('Your share of Us')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Worth a look' })).toHaveTextContent(
      'Food is $40 over its $400 budget.',
    )
  })

  it('sorts a charge that needs a category', async () => {
    const user = userEvent.setup()
    renderMine()
    expect(await screen.findByText('1 to sort')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^FairPrice Xtra/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Pick a category' })
    await user.click(within(sheet).getByRole('button', { name: 'Food' }))
    expect(toast).toHaveBeenCalledWith('Filed under Food')
    expect(screen.queryByText('1 to sort')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^FairPrice Xtra/ })).toHaveTextContent('· Food')
  })

  it('opens a sorted charge to edit it', async () => {
    const user = userEvent.setup()
    renderMine()
    await user.click(await screen.findByRole('button', { name: /^Din Tai Fung/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Edit charge' })
    expect(within(sheet).getByLabelText('What was it')).toHaveValue('Din Tai Fung')
  })

  it('adds a charge, and the total goes up', async () => {
    const user = userEvent.setup()
    renderMine()
    await user.click(await screen.findByRole('button', { name: 'Add a charge' }))
    const sheet = await screen.findByRole('dialog', { name: 'Add a charge' })
    await user.type(within(sheet).getByLabelText('What was it'), 'Toast Box')
    await user.type(within(sheet).getByLabelText('Amount'), '10')
    await user.selectOptions(within(sheet).getByLabelText(/^Category/), 'Food')
    await user.click(within(sheet).getByRole('button', { name: 'Save charge' }))
    expect(await screen.findByText('$2,328')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Toast Box/ })).toBeInTheDocument()
  })

  it('shows last month without the tips, which are about this month', async () => {
    const user = userEvent.setup()
    renderMine()
    await user.click(await screen.findByRole('button', { name: 'Previous month' }))
    expect(await screen.findByText(/^Spent in November/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Worth a look' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Zalora/ })).toBeInTheDocument()
  })

  it('starts empty', async () => {
    renderMine('empty')
    expect(await screen.findByText('$0')).toBeInTheDocument()
    expect(screen.getByText('Nothing added this month yet.')).toBeInTheDocument()
  })
})
