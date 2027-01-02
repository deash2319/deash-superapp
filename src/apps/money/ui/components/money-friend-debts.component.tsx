import type { FriendDebt, FriendSplitReading } from '../../domain/money-friend-split.entity'
import { formatMoney } from '../../domain/money-amount.entity'
import type { BillPayer } from '../../domain/money-friend.entity'
import { useMoneyNames } from '../hooks/use-money-store.hook'
import { MoneySignedAmount } from './money-signed-amount.component'

const listOf = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

type MoneyFriendDebtsProps = {
  reading: Extract<FriendSplitReading, { ok: true }>
  payer: BillPayer
  present: readonly string[]
  friendName: (id: string) => string
}

/** What saving a bill does: who owes whom, and what Money leaves to the others. */
export const MoneyFriendDebts = ({
  reading,
  payer,
  present,
  friendName,
}: MoneyFriendDebtsProps) => {
  const { me, partner, nameOf } = useMoneyNames()
  const lineOf = ({ friendId, memberId, direction, owesCents }: FriendDebt) => {
    const isMine = memberId === me.id
    const [from, to] =
      direction === 'to-member'
        ? [friendName(friendId), isMine ? 'you' : nameOf(memberId)]
        : [nameOf(memberId), friendName(friendId)]
    return {
      text: `${from} ${from === 'You' ? 'owe' : 'owes'} ${to}`,
      cents: direction === 'to-member' ? owesCents : -owesCents,
      isMine,
    }
  }
  const members = [me.id, partner?.id]
  const others =
    payer.kind === 'friend'
      ? present.filter((id) => id !== payer.id && !members.includes(id)).map(friendName)
      : []
  const { debts, betweenYou } = reading
  return (
    <div
      role="status"
      className="flex flex-col gap-1 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground"
    >
      {debts.length === 0 && <p>Nothing is owed for it.</p>}
      {debts.map((debt) => {
        const { text, cents, isMine } = lineOf(debt)
        return (
          <p key={`${debt.friendId} ${debt.memberId}`} className="flex justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{text}</span>
            {isMine ? (
              <MoneySignedAmount cents={cents} />
            ) : (
              <span className="font-semibold">{formatMoney(Math.abs(cents), { exact: true })}</span>
            )}
          </p>
        )
      })}
      {others.length > 0 && (
        <p>
          {listOf(others)} {others.length === 1 ? 'pays' : 'pay'} {friendName(payer.id)} directly,
          so that isn’t tracked.
        </p>
      )}
      {betweenYou && betweenYou.owesCents > 0 && (
        <p>
          {betweenYou.memberId === me.id ? 'Your' : `${nameOf(betweenYou.memberId)}’s`} part,{' '}
          {formatMoney(betweenYou.owesCents, { exact: true })}, is between the two of you. Add it in
          Us.
        </p>
      )}
    </div>
  )
}
