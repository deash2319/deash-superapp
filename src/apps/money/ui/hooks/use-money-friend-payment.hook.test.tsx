import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { AccountOf, pressUndo, renderWithFriends } from '../components/money-friends.fixture'
import type { FriendAccount } from '../../domain/money-friend.entity'
import { useFriendPayment } from './use-money-friend-payment.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Pay = ({ account }: { account: FriendAccount }) => {
  const { record } = useFriendPayment(account)
  const pay = (amountCents: number) => record({ id: 'pay', amountCents, paidOn: '2026-12-20' })
  return <button onClick={() => pay(account.netCents)}>{`owes ${account.netCents}`}</button>
}

it('records a payment, and its message can undo it', async () => {
  const user = userEvent.setup()
  await renderWithFriends(
    <AccountOf name="Robin">{(account) => <Pay account={account} />}</AccountOf>,
  )
  await user.click(screen.getByRole('button', { name: 'owes 7000' }))
  expect(await screen.findByRole('button', { name: 'owes 0' })).toBeInTheDocument()
  expect(toast).toHaveBeenLastCalledWith('All settled with Robin', expect.anything())
  pressUndo()
  await waitFor(() => expect(screen.getByRole('button', { name: 'owes 7000' })).toBeInTheDocument())
})
