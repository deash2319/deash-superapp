import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyFriendGroupSheet } from './money-friend-group-sheet.component'
import { renderWithFriends } from './money-friends.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onClose = vi.fn()
const DanceCrew = () => {
  const [crew] = useMoneyStore().data.friends.groups
  return <MoneyFriendGroupSheet target={crew ?? null} onClose={onClose} />
}

beforeEach(() => vi.clearAllMocks())

describe('MoneyFriendGroupSheet', () => {
  it('makes a group, with a friend typed in it', async () => {
    const user = userEvent.setup()
    const { read } = await renderWithFriends(
      <MoneyFriendGroupSheet target="new" onClose={onClose} />,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Give the group a name.')
    await user.type(screen.getByLabelText('Name'), 'Uni')
    await user.click(screen.getByRole('button', { name: /^Icon/ }))
    await user.click(screen.getByRole('button', { name: '🎓' }))
    await user.click(screen.getByRole('checkbox', { name: 'Alex' }))
    await user.click(screen.getByRole('button', { name: 'Add a new friend' }))
    await user.type(screen.getByLabelText('Friend’s name'), 'Kai')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Tap Add to save Kai first.')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('checkbox', { name: 'Kai' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const { groups, friends } = await read()
    const uni = groups.find(({ name }) => name === 'Uni')
    expect(uni?.icon).toBe('🎓')
    expect(uni?.friendIds.map((id) => friends.find((each) => each.id === id)?.name)).toEqual([
      'Alex',
      'Kai',
    ])
  })

  it('takes someone out, or deletes the group after asking', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    const { read } = await renderWithFriends(<DanceCrew />)
    await user.click(screen.getByRole('checkbox', { name: 'Sam' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await read()).groups[0]?.friendIds).toHaveLength(2))
    await user.click(screen.getByRole('button', { name: 'Delete group' }))
    await waitFor(async () => expect((await read()).groups).toEqual([]))
    expect(confirm).toHaveBeenCalledOnce()
    expect((await read()).friends).toHaveLength(4)
  })
})
