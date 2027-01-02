import { formatSigned } from './money-amount.entity'
import type { FriendAccount } from './money-friend.entity'
import { dayLabel } from './money-month.entity'

/** `$60.00`, or `−$20.00` with a real minus sign. */
const signed = (cents: number) => formatSigned(cents).replace('+', '')

/**
 * A message to send a friend by hand: what is open between them and whoever copies it, and the
 * total. Only offered when they owe something. The app never sends it.
 */
export const reminderText = ({
  friend,
  open,
  adjustmentCents,
  netCents,
}: Pick<FriendAccount, 'friend' | 'open' | 'adjustmentCents' | 'netCents'>) => {
  const oldestFirst = [...open].reverse()
  const line = ({ bill, cents }: FriendAccount['open'][number]) =>
    `• ${bill.description}${cents < 0 ? ', you paid' : ''} (${dayLabel(bill.spentOn)}): ${signed(cents)}`
  const rest = adjustmentCents < 0 ? 'Paid already' : 'From earlier bills'
  return [
    `Hi ${friend.name}! Here’s what’s left between us:`,
    '',
    ...oldestFirst.filter(({ cents }) => cents >= 0).map(line),
    ...oldestFirst.filter(({ cents }) => cents < 0).map(line),
    ...(adjustmentCents === 0 ? [] : [`• ${rest}: ${signed(adjustmentCents)}`]),
    '',
    `Total: ${signed(netCents)}`,
    '',
    'You can PayNow me when you’re free. Thank you!',
  ].join('\n')
}
