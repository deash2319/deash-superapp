import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountOf, pressUndo, renderWithFriends } from './money-friends.fixture'
import { MoneyFriendSheet } from './money-friend-sheet.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onClose = vi.fn()
const onRemoved = vi.fn()
const open = () =>
  renderWithFriends(
    <AccountOf name="Robin">
      {({ friend }) => (
        <MoneyFriendSheet
          friend={friend}
          isUnsettled
          isOpen
          onClose={onClose}
          onRemoved={onRemoved}
        />
      )}
    </AccountOf>,
  )

beforeEach(() => vi.clearAllMocks())

describe('MoneyFriendSheet', () => {
  it('renames a friend and keeps their PayNow name', async () => {
    const user = userEvent.setup()
    const { read } = await open()
    await user.clear(screen.getByLabelText('Name'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter their name.')
    await user.type(screen.getByLabelText('Name'), 'Robyn')
    await user.type(screen.getByLabelText('PayNow name (optional)'), 'TAN ROBYN')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect((await read()).friends).toContainEqual(
      expect.objectContaining({ name: 'Robyn', paynowName: 'TAN ROBYN' }),
    )
  })

  it('asks before taking another friend’s name', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    await open()
    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'Sam')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(confirm).toHaveBeenCalledWith('There is already a Sam. Save another one?')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('warns before removing someone who is not settled, and Undo brings them back', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    const { read } = await open()
    await user.click(screen.getByRole('button', { name: 'Remove friend' }))
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/^Not everything with Robin/))
    expect(onRemoved).not.toHaveBeenCalled()
    confirm.mockReturnValueOnce(true)
    await user.click(screen.getByRole('button', { name: 'Remove friend' }))
    await waitFor(() => expect(onRemoved).toHaveBeenCalled())
    const isListed = async () =>
      (await read()).accounts.some(({ friend }) => friend.name === 'Robin')
    expect(await isListed()).toBe(false)
    pressUndo()
    await waitFor(async () => expect(await isListed()).toBe(true))
  })
})
