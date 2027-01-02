import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { AccountOf, renderWithFriends } from './money-friends.fixture'
import { MoneyFriendReminderSheet } from './money-friend-reminder-sheet.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onClose = vi.fn()
const open = () =>
  renderWithFriends(
    <AccountOf name="Robin">
      {(account) => <MoneyFriendReminderSheet account={account} isOpen onClose={onClose} />}
    </AccountOf>,
  )

beforeEach(() => vi.clearAllMocks())

describe('MoneyFriendReminderSheet', () => {
  it('copies the words as they were changed, and sends nothing', async () => {
    const user = userEvent.setup()
    await open()
    const field = screen.getByLabelText('Message')
    expect(field).toHaveValue(
      [
        'Hi Robin! Here’s what’s left between us:',
        '',
        '• Concert tickets (3 Dec): $60.00',
        '• Hotpot dinner (8 Dec): $30.00',
        '• Brunch, you paid (5 Dec): −$20.00',
        '',
        'Total: $70.00',
        '',
        'You can PayNow me when you’re free. Thank you!',
      ].join('\n'),
    )
    await user.type(field, ' 🙏')
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(await navigator.clipboard.readText()).toMatch(/Thank you! 🙏$/)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('says how to copy by hand when the browser refuses', async () => {
    const user = userEvent.setup()
    await open()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('no'))
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/^Could not copy/))
    expect(onClose).not.toHaveBeenCalled()
  })
})
