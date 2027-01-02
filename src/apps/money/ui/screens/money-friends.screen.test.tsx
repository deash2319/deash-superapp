import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMockMoneyContainer } from '../../server/money.container'
import { friendsToday, renderWithFriends } from '../components/money-friends.fixture'
import { MoneyFriendsScreen } from './money-friends.screen'

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/money/record/friends',
}))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const people = () =>
  within(screen.getByRole('region', { name: 'People' }))
    .getAllByRole('link')
    .slice(1)
    .map(({ textContent }) => textContent)

describe('MoneyFriendsScreen', () => {
  it('shows one net figure for all, and one for each friend', async () => {
    await renderWithFriends(<MoneyFriendsScreen />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Friends owe you$75.00')
    expect(screen.getByText('$90.00 to come, $15.00 to pay')).toBeInTheDocument()
    expect(people()).toEqual([
      'KKit1 bill, Kit paid−$15.00',
      'RRobin3 bills+$70.00',
      'SSam1 bill+$20.00',
      'AAlexNothing open',
    ])
    expect(screen.getByText('Friends owe Ash $14.00')).toBeInTheDocument()
  })

  it('leads to each friend and to the groups', async () => {
    await renderWithFriends(<MoneyFriendsScreen />)
    expect(screen.getByRole('link', { name: /Robin/ })).toHaveAttribute(
      'href',
      '/money/record/friends/mock-friend-robin',
    )
    expect(screen.getByRole('link', { name: 'Groups' })).toHaveAttribute(
      'href',
      '/money/record/friends/groups',
    )
  })

  it('starts empty and explains, and opens the form for the first bill', async () => {
    const user = userEvent.setup()
    await renderWithFriends(<MoneyFriendsScreen />, {
      app: createMockMoneyContainer('empty', friendsToday),
      hasPartner: false,
    })
    expect(screen.getByText(/^No friends yet/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add a friends’ bill' }))
    expect(screen.getByRole('dialog', { name: 'Add a friends’ bill' })).toBeInTheDocument()
  })

  it('turns to “You owe friends” when that is more', async () => {
    const app = createMockMoneyContainer('empty', friendsToday)
    await app.saveFriendBill({
      id: 'b',
      isNew: true,
      spentOn: '2026-12-11',
      description: 'Lunch',
      note: null,
      amountCents: 3000,
      present: ['mock-me', 'kai'],
      payer: { kind: 'friend', id: 'kai' },
      exact: null,
      newFriends: [{ id: 'kai', name: 'Kai' }],
      seen: null,
    })
    await renderWithFriends(<MoneyFriendsScreen />, { app })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('You owe friends$15.00')
  })

  it('brings a removed friend back', async () => {
    const user = userEvent.setup()
    const app = createMockMoneyContainer('sample', friendsToday)
    await app.setFriendRemoved('mock-friend-robin', true)
    await renderWithFriends(<MoneyFriendsScreen />, { app })
    expect(people()).toHaveLength(3)
    await user.click(screen.getByText('Removed (1)'))
    await user.click(screen.getByRole('button', { name: 'Bring back Robin' }))
    await waitFor(() => expect(people()).toHaveLength(4))
  })
})
