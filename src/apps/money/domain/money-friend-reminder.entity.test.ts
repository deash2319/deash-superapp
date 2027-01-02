import { expect, it } from 'vitest'
import type { FriendAccount } from './money-friend.entity'
import { reminderText } from './money-friend-reminder.entity'

const entry = (description: string, spentOn: string, cents: number) =>
  ({ bill: { description, spentOn }, share: {}, cents }) as FriendAccount['open'][number]

const account = {
  friend: { name: 'Mei' },
  netCents: 6338,
  adjustmentCents: 0,
  open: [
    entry('Steamboat House', '2027-01-02', 2338),
    entry('Brunch', '2027-01-01', -2000),
    entry('Concert tickets', '2026-12-30', 6000),
  ],
} as FriendAccount

it('lists what is open with dates, oldest first, what you owe after it, then the total', () => {
  expect(reminderText(account)).toBe(
    [
      'Hi Mei! Here’s what’s left between us:',
      '',
      '• Concert tickets (30 Dec): $60.00',
      '• Steamboat House (2 Jan): $23.38',
      '• Brunch, you paid (1 Jan): −$20.00',
      '',
      'Total: $63.38',
      '',
      'You can PayNow me when you’re free. Thank you!',
    ].join('\n'),
  )
})

it('puts part payments and later changes on one line, so the lines always add up', () => {
  expect(reminderText({ ...account, netCents: 5338, adjustmentCents: -1000 })).toContain(
    '• Earlier payments and changes: −$10.00\n\nTotal: $53.38',
  )
  expect(reminderText({ ...account, netCents: 6400, adjustmentCents: 62 })).toContain(
    '• Earlier payments and changes: $0.62\n\nTotal: $64.00',
  )
})
