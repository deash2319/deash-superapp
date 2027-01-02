import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockMoneyContainer } from '../../server/money.container'
import { AccountOf, friendsToday, renderWithFriends } from './money-friends.fixture'
import { MoneyFriendAccount } from './money-friend-account.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onOpenBill = vi.fn()
const open = (
  name: string,
  isPartners = false,
  app = createMockMoneyContainer('sample', friendsToday),
) =>
  renderWithFriends(
    <AccountOf name={name} isPartners={isPartners}>
      {(account) => <MoneyFriendAccount account={account} onOpenBill={onOpenBill} />}
    </AccountOf>,
    { app },
  )
const rows = (section: string) =>
  within(screen.getByRole('region', { name: section }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent)

beforeEach(() => vi.clearAllMocks())

describe('MoneyFriendAccount', () => {
  it('shows what they owe, every open bill with who paid, and what was paid', async () => {
    await open('Robin')
    expect(screen.getByText('Robin owes you')).toBeInTheDocument()
    expect(screen.getByText('$70.00')).toBeInTheDocument()
    expect(rows('Not settled with you')).toEqual([
      'Hotpot dinner8 Dec · you paid+$30.00',
      'Brunch5 Dec · Robin paid−$20.00',
      'Concert tickets3 Dec · you paid+$60.00',
    ])
    const paid = screen.getByRole('region', { name: 'Paid with you' })
    expect(paid).toHaveTextContent('Robin paid you2 Dec · 1 bill$25.00')
    expect(paid).toHaveTextContent('Birthday present1 Dec · you paid+$25.00')
  })

  it('opens a bill to change it', async () => {
    const user = userEvent.setup()
    await open('Robin')
    await user.click(screen.getByRole('button', { name: /^Brunch/ }))
    expect(onOpenBill).toHaveBeenCalledWith(expect.objectContaining({ description: 'Brunch' }))
  })

  it('shows a part payment as an adjustment, so the list adds up', async () => {
    await open('Sam')
    expect(screen.getByText('$20.00')).toBeInTheDocument()
    expect(rows('Not settled with you')).toEqual([
      'Hotpot dinner8 Dec · you paid+$30.00',
      'AdjustmentsPart payments, and changes to settled bills−$10.00',
    ])
    expect(screen.getByText(/^Part payments/)).not.toHaveClass('truncate')
  })

  it('says “I paid” when you owe, with no reminder', async () => {
    await open('Kit')
    expect(screen.getByText('You owe Kit')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'I paid' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reminder' })).not.toBeInTheDocument()
  })

  it('has no reminder for what is owed to the other of you', async () => {
    await open('Alex', true)
    expect(screen.getByText('Alex owes Ash')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark as paid' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reminder' })).not.toBeInTheDocument()
  })

  it('undoes a payment after asking, which opens its bills again', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    await open('Robin')
    const undo = screen.getByRole('button', { name: 'Undo the payment of $25.00', hidden: true })
    await user.click(screen.getByText('Robin paid you'))
    await user.click(undo)
    expect(screen.getByText('$70.00')).toBeInTheDocument()
    confirm.mockReturnValueOnce(true)
    await user.click(undo)
    expect(await screen.findByText('$95.00')).toBeInTheDocument()
    expect(rows('Not settled with you')).toHaveLength(4)
  })

  it('settles bills that cancel out without any money', async () => {
    const user = userEvent.setup()
    const app = createMockMoneyContainer('sample', friendsToday)
    await app.saveFriendBill({
      id: 'even',
      isNew: true,
      spentOn: '2026-12-11',
      description: 'Lunch',
      note: null,
      amountCents: 3000,
      present: ['mock-me', 'mock-friend-kit'],
      payer: { kind: 'member', id: 'mock-me' },
      exact: null,
      newFriends: [],
      seen: null,
    })
    await open('Kit', false, app)
    await user.click(screen.getByRole('button', { name: 'Mark as settled' }))
    await waitFor(() => expect(screen.getByText('All settled')).toBeInTheDocument())
    expect(screen.getByRole('region', { name: 'Paid with you' })).toHaveTextContent(
      'Settled, nothing to pay20 Dec · 2 bills$0.00',
    )
  })
})
