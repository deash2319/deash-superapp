import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MoneyStore } from '../components/money-store.component'
import { balanceHeadline, MoneyUsScreen } from './money-us.screen'

vi.mock('next/navigation', () => ({ usePathname: () => '/money/us' }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderUs = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <MoneyStore start={start} today={today}>
      <MoneyUsScreen />
    </MoneyStore>,
  )

describe('MoneyUsScreen', () => {
  it('shows who owes whom and who paid what', async () => {
    renderUs()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ash owes you $410' }),
    ).toBeInTheDocument()
    expect(screen.getByText('You and Ash see this')).toBeInTheDocument()
    expect(screen.getByText('You paid').nextSibling).toHaveTextContent('$1,480')
    expect(screen.getByText('Ash paid').nextSibling).toHaveTextContent('$660')
    expect(screen.getByText('Total, split 50/50').nextSibling).toHaveTextContent('$2,140')
    expect(screen.getByRole('list', { name: 'Shared spending by category' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Wedding pot' })).toBeInTheDocument()
    expect(screen.getByText('28 Nov: Ash paid you $300.00')).toBeInTheDocument()
  })

  it('leads to what friends owe', async () => {
    renderUs()
    const nav = within(await screen.findByRole('navigation', { name: 'Us' }))
    expect(nav.getByRole('link', { name: 'Friends' })).toHaveAttribute('href', '/money/us/friends')
    expect(nav.getByRole('link', { name: 'The two of us' })).toHaveAttribute('aria-current', 'page')
  })

  it('settles up, and the two of you are even', async () => {
    const user = userEvent.setup()
    renderUs()
    await user.click(await screen.findByRole('button', { name: 'Settle up' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settle up' })
    await user.click(within(sheet).getByRole('button', { name: 'Record payment' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'You and Ash are even' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Settle up' })).not.toBeInTheDocument()
  })

  it('adds a shared expense, and the balance moves', async () => {
    const user = userEvent.setup()
    renderUs()
    await user.click(await screen.findByRole('button', { name: 'Add shared expense' }))
    const sheet = await screen.findByRole('dialog', { name: 'Add shared expense' })
    await user.type(within(sheet).getByLabelText('What was it'), 'IKEA')
    await user.type(within(sheet).getByLabelText('Amount'), '100')
    await user.click(within(sheet).getByRole('button', { name: 'Save to Us' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ash owes you $460' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^IKEA/ })).toBeInTheDocument()
  })

  it('opens a shared bill and a pot to edit', async () => {
    const user = userEvent.setup()
    renderUs()
    await user.click(await screen.findByRole('button', { name: /^Burnt Ends/ }))
    expect(await screen.findByRole('dialog', { name: 'Edit shared expense' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    const pot = screen.getByRole('region', { name: 'Wedding pot' })
    await user.click(within(pot).getByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit pot' })).toBeInTheDocument()
  })

  it('starts a new pot', async () => {
    const user = userEvent.setup()
    renderUs('empty')
    expect(
      await screen.findByText('Start a pot for something you are saving towards.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'New pot' }))
    const sheet = await screen.findByRole('dialog', { name: 'New pot' })
    await user.type(within(sheet).getByLabelText('Saving for'), 'Japan trip')
    await user.type(within(sheet).getByLabelText('Target'), '6000')
    await user.click(within(sheet).getByRole('button', { name: 'Save pot' }))
    expect(await screen.findByRole('region', { name: 'Japan trip pot' })).toBeInTheDocument()
  })
})

describe('balanceHeadline', () => {
  it('says who owes whom from your side', () => {
    expect(balanceHeadline(41_000, 'Ash')).toBe('Ash owes you $410')
    expect(balanceHeadline(-1_050, 'Ash')).toBe('You owe Ash $10.50')
    expect(balanceHeadline(0, 'Ash')).toBe('You and Ash are even')
  })
})
