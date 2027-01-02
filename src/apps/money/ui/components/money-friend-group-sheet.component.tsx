'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { FriendGroup } from '../../domain/money-friend.entity'
import { friendsFromTyped, type TypedFriend } from '../../domain/money-typed-friend.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyEmojiField } from './money-emoji-field.component'
import { MoneyFormError } from './money-form.component'
import { MoneyFriendAvatar } from './money-friend-avatar.component'
import { MoneyNewFriend } from './money-new-friend.component'

/** The group being edited, `'new'` for a new one, or null when the sheet is closed. */
export type FriendGroupSheetTarget = FriendGroup | 'new' | null

type GroupFormProps = { editing: FriendGroup | null; onDone: () => void }

const GroupForm = ({ editing, onDone }: GroupFormProps) => {
  const { data, today, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  // Made once per open form, so sending it again never adds the group twice.
  const [id] = useState(() => editing?.id ?? crypto.randomUUID())
  const [icon, setIcon] = useState(editing?.icon ?? '👋')
  const [friendIds, setFriendIds] = useState<readonly string[]>(editing?.friendIds ?? [])
  const [typed, setTyped] = useState<readonly TypedFriend[]>([])
  const [typing, setTyping] = useState<string | null>(null)
  const [error, setError] = useState('')
  const saved = data.friends.friends
  const everyone = [...saved, ...(friendsFromTyped(typed, saved, today) ?? [])].filter(
    ({ isRemoved }) => !isRemoved,
  )

  const toggle = (friendId: string) =>
    setFriendIds(
      friendIds.includes(friendId)
        ? friendIds.filter((each) => each !== friendId)
        : [...friendIds, friendId],
    )

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '')
    if (name.trim() === '') return setError('Give the group a name.')
    if (typing?.trim()) return setError(`Tap Add to save ${typing.trim()} first.`)
    setError('')
    const draft = { id, isNew: editing === null, name, icon, friendIds, newFriends: typed }
    const result = await once(() => run((app) => app.saveFriendGroup(draft), 'Saved'))
    if (result?.ok) onDone()
  }

  const remove = async () => {
    if (!editing) return
    if (!window.confirm(`Delete the group ${editing.name}? Your friends and bills stay.`)) return
    const result = await once(() => run((app) => app.deleteFriendGroup(editing.id), 'Deleted'))
    if (result?.ok) onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <MoneyEmojiField value={icon} onChange={setIcon} />
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 type-caption">
          Name
          <Input name="name" defaultValue={editing?.name ?? ''} autoComplete="off" />
        </label>
      </div>
      <fieldset>
        <legend className="sr-only">Who is in it</legend>
        <div className="divide-y border-y">
          {everyone.map((friend) => (
            <label key={friend.id} className="flex min-h-12 items-center gap-3">
              <MoneyFriendAvatar friend={friend} />
              <span className="min-w-0 flex-1 truncate">{friend.name}</span>
              <input
                type="checkbox"
                checked={friendIds.includes(friend.id)}
                onChange={() => toggle(friend.id)}
                className="size-5 accent-primary"
              />
            </label>
          ))}
        </div>
      </fieldset>
      <MoneyNewFriend
        friends={everyone}
        label="Add a new friend"
        typing={typing}
        onTyping={setTyping}
        onAdd={(friend) => {
          setTyped([...typed, friend])
          setFriendIds([...friendIds, friend.id])
        }}
      />
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        Save
      </Button>
      {editing && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          disabled={isBusy}
          onClick={remove}
        >
          Delete group
        </Button>
      )}
    </form>
  )
}

type MoneyFriendGroupSheetProps = { target: FriendGroupSheetTarget; onClose: () => void }

/** A group's icon, name and who is in it. */
export const MoneyFriendGroupSheet = ({ target, onClose }: MoneyFriendGroupSheetProps) => {
  const editing = target === 'new' ? null : target
  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={editing?.name ?? 'New group'}
      description="Tick who belongs. Old bills don’t change."
    >
      {target !== null && (
        <GroupForm key={editing?.id ?? 'new'} editing={editing} onDone={onClose} />
      )}
    </Sheet>
  )
}
