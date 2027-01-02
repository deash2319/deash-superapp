import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockMoneyContainer } from '../../server/money.container'
import { MoneyFriendBillSheet } from './money-friend-bill-sheet.component'
import { friendsToday, readFriends, renderWithFriends } from './money-friends.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onClose = vi.fn()
const openNew = () => renderWithFriends(<MoneyFriendBillSheet target="new" onClose={onClose} />)
const openBill = async (description: string) => {
  const app = createMockMoneyContainer('sample', friendsToday)
  const { accounts, partnerAccounts } = await readFriends(app)
  const bill = [...accounts, ...partnerAccounts]
    .flatMap(({ open }) => open)
    .find((entry) => entry.bill.description === description)?.bill
  if (!bill) throw new Error(`no ${description}`)
  return renderWithFriends(<MoneyFriendBillSheet target={bill} onClose={onClose} />, { app })
}
const group = (name: string) => within(screen.getByRole('group', { name }))
const save = () => screen.getByRole('button', { name: 'Save' })

beforeEach(() => vi.clearAllMocks())

describe('MoneyFriendBillSheet', () => {
  it('saves a bill a friend paid, with a friend typed on it', async () => {
    const user = userEvent.setup()
    const { read } = await openNew()
    await user.type(screen.getByLabelText('What was it'), 'Supper')
    await user.type(screen.getByLabelText('Amount (SGD)'), '60')
    await user.click(group('Who’s in').getByRole('button', { name: 'Sam' }))
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.type(screen.getByLabelText('Friend’s name'), 'Jun{Enter}')
    await user.click(group('Who paid').getByRole('button', { name: 'Jun' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'You owe Jun−$20.00Sam pays Jun directly, so that isn’t tracked.',
    )
    await user.click(save())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const jun = (await read()).accounts.find(({ friend }) => friend.name === 'Jun')
    expect(jun).toMatchObject({ netCents: -2000 })
  })

  it('says what is missing, one thing at a time', async () => {
    const user = userEvent.setup()
    await openNew()
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Say what it was.')
    await user.type(screen.getByLabelText('What was it'), 'Supper')
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the amount.')
    await user.type(screen.getByLabelText('Amount (SGD)'), '60')
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a friend who was in on it.')
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.type(screen.getByLabelText('Friend’s name'), 'Jun')
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Tap Add to put Jun on the bill first.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('opens a bill as it was saved, and changes it', async () => {
    const user = userEvent.setup()
    const { read } = await openBill('Concert tickets')
    expect(screen.getByLabelText('Amount (SGD)')).toHaveValue('120.00')
    expect(group('Who’s in').getByRole('button', { name: 'Robin', pressed: true })).toBeVisible()
    await user.click(group('Who’s in').getByRole('button', { name: 'Sam' }))
    await user.click(save())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const nets = (await read()).accounts.map(({ friend, netCents }) => [friend.name, netCents])
    expect(nets).toContainEqual(['Robin', 5000])
    expect(nets).toContainEqual(['Sam', 6000])
  })

  it('shows what the other of you changed meanwhile, and asks which to keep', async () => {
    const user = userEvent.setup()
    const { app, read } = await openBill('Concert tickets')
    const [ticketsNow] = (await read()).bills.filter(({ id }) => id === 'mock-friends-tickets')
    if (!ticketsNow?.present) throw new Error('no tickets')
    const { payer, spentOn, description, present, id } = ticketsNow
    const theirs = { id, isNew: false, payer, spentOn, description, present, exact: null }
    await app.saveFriendBill({
      ...theirs,
      amountCents: 14_000,
      note: null,
      newFriends: [],
      seen: null,
    })
    await user.type(screen.getByLabelText('Note (optional)'), 'Row 5')
    await user.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This bill was changed meanwhile: Concert tickets, $140.00, 3 Dec, you paid.',
    )
    expect(save()).toBeDisabled()
    // Beside the button it holds back, which stays in reach while the form scrolls.
    expect(screen.getByRole('alert').closest('[data-over-page]')).toContainElement(save())
    await user.click(screen.getByRole('button', { name: 'Keep what I typed' }))
    await user.click(save())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect((await read()).bills).toContainEqual(
      expect.objectContaining({ id, amountCents: 12_000, note: 'Row 5' }),
    )
  })

  it('deletes a bill after asking', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    const { read } = await openBill('Concert tickets')
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Payments stay as they are.'))
    expect((await read()).accounts).toContainEqual(
      expect.objectContaining({
        friend: expect.objectContaining({ name: 'Robin' }),
        netCents: 1000,
      }),
    )
  })
})
