'use client'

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
import { useBillPeople } from '../hooks/use-money-bill-people.hook'
import { useMoneyNames } from '../hooks/use-money-store.hook'
import { MoneyPersonAvatar } from './money-person-avatar.component'
import { MoneyPersonChip } from './money-person-chip.component'
import { MoneyWhoWasThere } from './money-who-was-there.component'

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
  const everyone = useBillPeople(friends)
  const { present, payer, exact } = value
  // You can pay for something you were not in on, so you stay in the list.
  const payers = everyone.filter(
    ({ id }) => present.includes(id) || id === payer.id || id === me.id,
  )
  const owing = everyone.filter(({ id }) => typedFor(value, members).includes(id))

  return (
    <>
      <MoneyWhoWasThere
        label="Who’s in"
        people={everyone}
        present={present}
        onToggle={(id) => onChange(withPerson(value, id))}
        groups={groups}
        onAddGroup={(friendIds) => onChange(withEveryone(value, friendIds))}
        friends={friends}
        newFriendLabel="New"
        typing={typing}
        onTyping={onTyping}
        onNewFriend={onNewFriend}
      />

      <fieldset className="flex flex-wrap gap-2">
        <legend className="pb-1.5 type-caption">Who paid</legend>
        {payers.map((person) => (
          <MoneyPersonChip
            key={person.id}
            name={person.name}
            avatar={<MoneyPersonAvatar person={person} />}
            isOn={person.id === payer.id}
            onPress={() => onChange({ ...value, payer: { kind: person.kind, id: person.id } })}
          />
        ))}
      </fieldset>

      {exact ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1.5 type-caption">What each owes</legend>
          {owing.map((person) => (
            <label key={person.id} className="flex items-center gap-3">
              <MoneyPersonAvatar person={person} />
              <span className="min-w-0 flex-1 truncate">{person.name}</span>
              <Input
                aria-label={`${person.name} ${person.isMe ? 'owe' : 'owes'}`}
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                className="w-32 text-right"
                value={exact[person.id] ?? ''}
                onChange={({ target }) =>
                  onChange({ ...value, exact: { ...exact, [person.id]: target.value } })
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
