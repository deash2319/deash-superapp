import type { BillPerson } from '../hooks/use-money-bill-people.hook'
import { MoneyAvatar } from './money-avatar.component'
import { MoneyFriendAvatar } from './money-friend-avatar.component'

type MoneyPersonAvatarProps = { person: BillPerson; className?: string }

/** Anyone on a bill as a small circle: one of the two of you, or a friend in their own colour. */
export const MoneyPersonAvatar = ({ person, className = 'size-8' }: MoneyPersonAvatarProps) =>
  person.colour === null ? (
    <MoneyAvatar
      name={person.fullName}
      tone={person.isMe ? 'me' : 'partner'}
      className={className}
    />
  ) : (
    <MoneyFriendAvatar
      friend={{ name: person.fullName, colour: person.colour }}
      className={className}
    />
  )
