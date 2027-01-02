import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { splitWithFriends } from '../../domain/money-friend-split.entity'
import type { BillPayer } from '../../domain/money-friend.entity'
import { MoneyFriendDebts } from './money-friend-debts.component'
import { renderWithFriends } from './money-friends.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const show = (payer: BillPayer, present: string[]) => {
  const reading = splitWithFriends({ amountCents: 6000, present, payer, exact: null }, [
    'mock-me',
    'mock-partner',
  ])
  if (!reading.ok) throw new Error(reading.message)
  return renderWithFriends(
    <MoneyFriendDebts
      reading={reading}
      payer={payer}
      present={present}
      friendName={(id) => id.toUpperCase()}
    />,
  )
}

describe('MoneyFriendDebts', () => {
  it('says what you owe a friend who paid, and what is left to the others', async () => {
    await show({ kind: 'friend', id: 'mei' }, ['mock-me', 'mei', 'jun'])
    expect(screen.getByRole('status')).toHaveTextContent(
      'You owe MEI−$20.00JUN pays MEI directly, so that isn’t tracked.',
    )
  })

  it('shows what the other of you owes the friend as theirs', async () => {
    await show({ kind: 'friend', id: 'mei' }, ['mock-me', 'mock-partner', 'mei'])
    expect(screen.getByRole('status')).toHaveTextContent('You owe MEI−$20.00Ash owes MEI$20.00')
  })

  it('sends what is between the two of you to Us', async () => {
    await show({ kind: 'member', id: 'mock-me' }, ['mock-me', 'mock-partner', 'mei'])
    expect(screen.getByRole('status')).toHaveTextContent(
      'MEI owes you+$20.00Ash’s part, $20.00, is between the two of you. Add it in Us.',
    )
  })
})
