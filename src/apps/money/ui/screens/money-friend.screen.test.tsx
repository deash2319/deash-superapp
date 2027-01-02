import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithFriends } from '../components/money-friends.fixture'
import { MoneyFriendScreen } from './money-friend.screen'

const push = vi.fn()
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push }),
}))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

describe('MoneyFriendScreen', () => {
  it('shows a friend, the groups they are in, and opens a bill', async () => {
    const user = userEvent.setup()
    await renderWithFriends(<MoneyFriendScreen friendId="mock-friend-robin" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Robin' })).toBeInTheDocument()
    expect(screen.getByText('Dance crew')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Brunch/ }))
    expect(screen.getByRole('dialog', { name: 'Edit friends’ bill' })).toBeInTheDocument()
  })

  it('keeps what they owe the other of you apart', async () => {
    await renderWithFriends(<MoneyFriendScreen friendId="mock-friend-alex" />)
    expect(screen.getByText('All settled')).toBeInTheDocument()
    const partners = within(screen.getByRole('region', { name: 'Alex and Ash' }))
    expect(partners.getAllByText('$14.00')).toHaveLength(1)
  })

  it('goes back to the list once they are removed', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await renderWithFriends(<MoneyFriendScreen friendId="mock-friend-robin" />)
    await user.click(screen.getByRole('button', { name: 'Edit Robin' }))
    await user.click(screen.getByRole('button', { name: 'Remove friend' }))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/money/record/friends'))
  })

  it('says so when there is no such friend', async () => {
    await renderWithFriends(<MoneyFriendScreen friendId="gone" />)
    expect(screen.getByText(/not in your friends any more/)).toBeInTheDocument()
  })
})
