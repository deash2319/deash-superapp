import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountOf, renderWithFriends } from './money-friends.fixture'
import { MoneyFriendPaymentSheet } from './money-friend-payment-sheet.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onClose = vi.fn()
const open = (name: string, isPartners = false) =>
  renderWithFriends(
    <AccountOf name={name} isPartners={isPartners}>
      {(account) => <MoneyFriendPaymentSheet account={account} isOpen onClose={onClose} />}
    </AccountOf>,
  )
const net = (
  friends: { accounts: { friend: { name: string }; netCents: number }[] },
  name: string,
) => friends.accounts.find(({ friend }) => friend.name === name)?.netCents

beforeEach(() => vi.clearAllMocks())

describe('MoneyFriendPaymentSheet', () => {
  it('opens with everything they owe, and saving it settles everything', async () => {
    const user = userEvent.setup()
    const { read } = await open('Robin')
    expect(screen.getByRole('dialog', { name: 'Robin paid you' })).toBeInTheDocument()
    expect(screen.getByLabelText('Amount')).toHaveValue('70.00')
    expect(screen.getByRole('status')).toHaveTextContent('settles everything between you, $70.00')
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const friends = await read()
    expect(net(friends, 'Robin')).toBe(0)
    expect(friends.accounts.find(({ friend }) => friend.name === 'Robin')?.open).toEqual([])
  })

  it('takes a part, which settles no bill', async () => {
    const user = userEvent.setup()
    const { read } = await open('Robin')
    await user.clear(screen.getByLabelText('Amount'))
    await user.type(screen.getByLabelText('Amount'), '20')
    expect(screen.getByRole('status')).toHaveTextContent('Part of $70.00.')
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect((await read()).accounts.find(({ friend }) => friend.name === 'Robin')).toMatchObject({
      netCents: 5000,
      adjustmentCents: -2000,
    })
  })

  it('says so when it is more than what is left, and nothing while it is unreadable', async () => {
    const user = userEvent.setup()
    await open('Robin')
    await user.clear(screen.getByLabelText('Amount'))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    await user.type(screen.getByLabelText('Amount'), '80')
    expect(screen.getByRole('status')).toHaveTextContent('$10.00 more than the $70.00 that is left')
  })

  it('goes the other way when you owe, and names the other of you on theirs', async () => {
    await open('Kit')
    expect(screen.getByRole('dialog', { name: 'You paid Kit' })).toBeInTheDocument()
  })

  it('names the other of you when it is theirs', async () => {
    await open('Alex', true)
    expect(screen.getByRole('dialog', { name: 'Alex paid Ash' })).toBeInTheDocument()
  })

  it('asks for an amount above nothing, and a day', async () => {
    const user = userEvent.setup()
    await open('Robin')
    await user.clear(screen.getByLabelText('Amount'))
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter how much was paid.')
    await user.type(screen.getByLabelText('Amount'), '5')
    await user.clear(screen.getByLabelText('Date'))
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick the day')
    expect(onClose).not.toHaveBeenCalled()
  })
})
