'use client'

import type { Friend, FriendGroup } from '../../domain/money-friend.entity'
import type { TypedFriend } from '../../domain/money-typed-friend.entity'
import type { BillPerson } from '../hooks/use-money-bill-people.hook'
import { MoneyNewFriend } from './money-new-friend.component'
import { MoneyPersonAvatar } from './money-person-avatar.component'
import { MoneyPersonChip } from './money-person-chip.component'

type MoneyWhoWasThereProps = {
  label: string
  people: readonly BillPerson[]
  present: readonly string[]
  onToggle: (id: string) => void
  /** Shortcuts: one tap puts everyone of a group in. */
  groups: readonly FriendGroup[]
  onAddGroup: (friendIds: readonly string[]) => void
  /** Everyone saved, with the ones typed just now, to notice a second one of the same name. */
  friends: readonly Friend[]
  newFriendLabel: string
  typing: string | null
  onTyping: (name: string | null) => void
  onNewFriend: (friend: TypedFriend) => void
}

/** Everyone who can be on a bill, to tap on or off, with groups and a field for someone new. */
export const MoneyWhoWasThere = ({
  label,
  people,
  present,
  onToggle,
  groups,
  onAddGroup,
  friends,
  newFriendLabel,
  typing,
  onTyping,
  onNewFriend,
}: MoneyWhoWasThereProps) => (
  <fieldset className="flex flex-wrap gap-2">
    <legend className="pb-1.5 type-caption">{label}</legend>
    {groups
      .filter(({ friendIds }) => friendIds.length > 0)
      .map(({ id, name, icon, friendIds }) => (
        <button
          key={id}
          type="button"
          aria-label={`Add everyone in ${name}`}
          onClick={() => onAddGroup(friendIds)}
          className="flex h-11 max-w-full items-center gap-1.5 rounded-full border border-input px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-accent"
        >
          <span aria-hidden>{icon}</span>
          <span className="truncate">{name}</span>
        </button>
      ))}
    {people.map((person) => (
      <MoneyPersonChip
        key={person.id}
        name={person.name}
        avatar={<MoneyPersonAvatar person={person} />}
        isOn={present.includes(person.id)}
        onPress={() => onToggle(person.id)}
      />
    ))}
    <MoneyNewFriend
      friends={friends}
      label={newFriendLabel}
      typing={typing}
      onTyping={onTyping}
      onAdd={onNewFriend}
    />
  </fieldset>
)
