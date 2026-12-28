import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MoneyStore } from '../components/money-store.component'
import { MoneyFriendsScreen } from './money-friends.screen'

vi.mock('next/navigation', () => ({ usePathname: () => '/money/us/friends' }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderFriends = async (start: 'sample' | 'empty' = 'sample') => {
  render(
    <MoneyStore start={start} today={today}>
      <MoneyFriendsScreen />
    </MoneyStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'To collect from friends' })
}

const owed = (label: string) => screen.getByText(label).nextSibling

describe('MoneyFriendsScreen', () => {
  it('shows what friends owe each of you, open bills first', async () => {
    await renderFriends()
    expect(owed('Friends owe you')).toHaveTextContent('$50')
    expect(owed('Friends owe Ash')).toHaveTextContent('$128')
    const open = screen.getByRole('region', { name: 'Still to collect' })
    expect(
      within(open)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Hotpot dinner', 'Concert tickets'])
    expect(screen.getByText('All paid (1)')).toBeInTheDocument()
  })

  it('takes a part payment, then all, and moves the bill to paid', async () => {
    const user = userEvent.setup()
    await renderFriends()
    const tickets = screen.getByRole('region', { name: 'Concert tickets' })
    await user.click(within(tickets).getByRole('button', { name: /^Alex/ }))
    let sheet = within(await screen.findByRole('dialog', { name: 'Alex' }))
    await user.type(sheet.getByLabelText('Paid so far, in total'), '28')
    await user.click(sheet.getByRole('button', { name: 'Save amount' }))
    expect(owed('Friends owe Ash')).toHaveTextContent('$100')
    await user.click(within(tickets).getByRole('button', { name: /^Alex/ }))
    sheet = within(await screen.findByRole('dialog', { name: 'Alex' }))
    await user.click(sheet.getByRole('button', { name: 'Paid all $128.00' }))
    expect(owed('Friends owe Ash')).toHaveTextContent('$0')
    expect(screen.getByText('All paid (2)')).toBeInTheDocument()
  })

  it('starts empty, and adds the first bill', async () => {
    const user = userEvent.setup()
    await renderFriends('empty')
    expect(screen.getByText(/^Nothing to collect/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add money to collect' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Add money to collect' }))
    await user.type(sheet.getByLabelText('What was it'), 'Steamboat')
    await user.type(sheet.getByLabelText('Amount to collect'), '45')
    await user.type(sheet.getByLabelText('Name'), 'Robin')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('region', { name: 'Steamboat' })).toBeInTheDocument()
    expect(owed('Friends owe you')).toHaveTextContent('$45')
  })
})
