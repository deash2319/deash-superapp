import { cn } from '@/lib/utils'
import type { Friend } from '../../domain/money-friend.entity'

/** Whole class names, so Tailwind finds them. */
const COLOURS = [
  'bg-(--money-friend-0)',
  'bg-(--money-friend-1)',
  'bg-(--money-friend-2)',
  'bg-(--money-friend-3)',
  'bg-(--money-friend-4)',
  'bg-(--money-friend-5)',
]

type MoneyFriendAvatarProps = { friend: Pick<Friend, 'name' | 'colour'>; className?: string }

/** A friend as a circle in their colour, with their first letter; the name stands beside it. */
export const MoneyFriendAvatar = ({ friend, className }: MoneyFriendAvatarProps) => (
  <span
    aria-hidden
    className={cn(
      'flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-(--money-friend-letter)',
      COLOURS[friend.colour % COLOURS.length],
      className,
    )}
  >
    {([...friend.name.trim()][0] ?? '?').toUpperCase()}
  </span>
)
