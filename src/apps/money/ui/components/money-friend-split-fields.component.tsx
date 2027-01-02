'use client'

import type { ReactNode } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import type { Friend, FriendGroup } from '../../domain/money-friend.entity'
import {
  toExact,
  withEveryone,
  withPerson,
  type FriendBillForm,
} from '../../domain/money-friend-form.entity'
import { typedFor } from '../../domain/money-friend-split.entity'
import type { TypedFriend } from '../../domain/money-typed-friend.entity'
import { useMoneyNames } from '../hooks/use-money-store.hook'
import { MoneyAvatar } from './money-avatar.component'
import { MoneyFriendAvatar } from './money-friend-avatar.component'
import { MoneyNewFriend } from './money-new-friend.component'
import { MoneyPersonChip } from './money-person-chip.component'

type Person = { id: string; name: string; kind: 'member' | 'friend'; avatar: ReactNode }

type MoneyFriendSplitFieldsProps = {
  value: FriendBillForm
  onChange: (form: FriendBillForm) => void
  /** Who can be picked: everyone not removed, whoever is on the bill, and the ones just typed. */
  friends: readonly Friend[]
  groups: readonly FriendGroup[]
  typing: string | null
  onTyping: (name: string | null) => void
  onNewFriend: (friend: TypedFriend) => void
}

/** Who was in on a bill, who paid, and what each owes: shared evenly, or typed by hand. */
export const MoneyFriendSplitFields = ({
  value,
  onChange,
  friends,
  groups,
  typing,
  onTyping,
  onNewFriend,
}: MoneyFriendSplitFieldsProps) => {
  const { me, partner } = useMoneyNames()
  const members = [me.id, ...(partner ? [partner.id] : [])]
  const everyone: Person[] = [
    {
      id: me.id,
      name: 'You',
      kind: 'member',
      avatar: <MoneyAvatar name={me.name} tone="me" />,
    },
    ...(partner
      ? [
          {
            id: partner.id,
            name: partner.name,
            kind: 'member' as const,
            avatar: <MoneyAvatar name={partner.name} />,
          },
        ]
      : []),
    ...friends.map((friend) => ({
      id: friend.id,
      name: friend.name,
      kind: 'friend' as const,
      avatar: <MoneyFriendAvatar friend={friend} className="size-8" />,
    })),
  ]
  const { present, payer, exact } = value
  // You can pay for something you were not in on, so you stay in the list.
  const payers = everyone.filter(
    ({ id }) => present.includes(id) || id === payer.id || id === me.id,
  )
  const owing = everyone.filter(({ id }) => typedFor(value, members).includes(id))

  return (
    <>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="pb-1.5 type-caption">Who’s in</legend>
        {groups
          .filter(({ friendIds }) => friendIds.length > 0)
          .map(({ id, name, icon, friendIds }) => (
            <button
              key={id}
              type="button"
              aria-label={`Add everyone in ${name}`}
              onClick={() => onChange(withEveryone(value, friendIds))}
              className="flex h-11 max-w-full items-center gap-1.5 rounded-full border border-input px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-accent"
            >
              <span aria-hidden>{icon}</span>
              <span className="truncate">{name}</span>
            </button>
          ))}
        {everyone.map(({ id, name, avatar }) => (
          <MoneyPersonChip
            key={id}
            name={name}
            avatar={avatar}
            isOn={present.includes(id)}
            onPress={() => onChange(withPerson(value, id))}
          />
        ))}
        <MoneyNewFriend
          friends={friends}
          label="New"
          typing={typing}
          onTyping={onTyping}
          onAdd={onNewFriend}
        />
      </fieldset>

      <fieldset className="flex flex-wrap gap-2">
        <legend className="pb-1.5 type-caption">Who paid</legend>
        {payers.map(({ id, name, kind, avatar }) => (
          <MoneyPersonChip
            key={id}
            name={name}
            avatar={avatar}
            isOn={id === payer.id}
            onPress={() => onChange({ ...value, payer: { kind, id } })}
          />
        ))}
      </fieldset>

      {exact ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1.5 type-caption">What each owes</legend>
          {owing.map(({ id, name, avatar }) => (
            <label key={id} className="flex items-center gap-3">
              {avatar}
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <Input
                aria-label={`${name} ${id === me.id ? 'owe' : 'owes'}`}
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                className="w-32 text-right"
                value={exact[id] ?? ''}
                onChange={({ target }) =>
                  onChange({ ...value, exact: { ...exact, [id]: target.value } })
                }
              />
            </label>
          ))}
          <Button
            type="button"
            variant="ghost"
            className="-ml-2 self-start px-2 text-sm text-primary"
            onClick={() => onChange({ ...value, exact: null })}
          >
            Share evenly
          </Button>
        </fieldset>
      ) : (
        <Button
          type="button"
          variant="ghost"
          className="-ml-2 self-start px-2 text-sm text-primary"
          onClick={() => onChange(toExact(value, members))}
        >
          Enter exact amounts
        </Button>
      )}
    </>
  )
}
