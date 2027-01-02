import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { testBill } from '../../domain/money-shared-expense.fixture'
import type { FriendBill, FriendShare } from '../../domain/money-friend.entity'
import type { ScanBills } from '../../server/money.container'
import { MoneyScanSaved } from './money-scan-saved.component'
import { MoneyStore } from './money-store.component'

const share = (friendId: string, memberId: string, owesCents: number) =>
  ({ id: friendId + memberId, friendId, memberId, owesCents }) as FriendShare
const expense = testBill('e', { paidBy: 'mock-me', amountCents: 3777, otherOwesCents: 1439 })
const bill = {
  payer: { kind: 'member', id: 'mock-me' },
  shares: [share('mock-friend-robin', 'mock-me', 2338), share('mock-friend-sam', 'mock-me', 2878)],
} as unknown as FriendBill

const renderSaved = async (bills: ScanBills) => {
  const onAgain = vi.fn()
  render(
    <MoneyStore start="sample" today={new Date(2026, 11, 20, 12)}>
      <MoneyScanSaved description="Steamboat House" bills={bills} onAgain={onAgain} />
    </MoneyStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Steamboat House saved' })
  return onAgain
}

it('says what went to Us and what went to Friends, with the way to both', async () => {
  const user = userEvent.setup()
  const onAgain = await renderSaved({ expense, bill })
  const us = screen.getByRole('link', { name: /^Us/ })
  expect(us).toHaveTextContent('$14.39')
  expect(us).toHaveTextContent('Added to what Ash owes you')
  expect(us).toHaveAttribute('href', '/money/record')
  const friends = screen.getByRole('link', { name: /^Friends/ })
  expect(friends).toHaveTextContent('$52.16')
  expect(friends).toHaveTextContent('Added to what friends owe you')
  expect(friends).toHaveAttribute('href', '/money/record/friends')
  await user.click(screen.getByRole('button', { name: 'Scan another' }))
  expect(onAgain).toHaveBeenCalledOnce()
})

it('says what the two of you owe a friend who paid', async () => {
  const robin = 'mock-friend-robin'
  const theirs = {
    payer: { kind: 'friend', id: robin },
    shares: [share(robin, 'mock-me', 2338), share(robin, 'mock-partner', 1439)],
  } as unknown as FriendBill
  await renderSaved({ expense: null, bill: theirs })
  expect(screen.queryByRole('link', { name: /^Us/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: /^Friends/ })).toHaveTextContent(
    'Added to what you and Ash owe Robin',
  )
})
