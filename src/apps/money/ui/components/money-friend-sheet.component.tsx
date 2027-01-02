'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { Friend } from '../../domain/money-friend.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'
import { isSecondOneMeant } from './money-new-friend.component'

type MoneyFriendSheetProps = {
  friend: Friend
  /** Something between them and either of you is still open, so removing them asks first. */
  isUnsettled: boolean
  isOpen: boolean
  onClose: () => void
  /** Called once they are hidden. */
  onRemoved: () => void
}

/** A friend's name and PayNow name, and the way to take them off the list. */
export const MoneyFriendSheet = ({
  friend,
  isUnsettled,
  isOpen,
  onClose,
  onRemoved,
}: MoneyFriendSheetProps) => {
  const { data, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '')
    if (name.trim() === '') return setError('Enter their name.')
    if (!isSecondOneMeant(data.friends.friends, name, friend.id)) return
    setError('')
    const paynowName = String(form.get('paynowName') ?? '') || null
    const draft = { id: friend.id, isNew: false, name, paynowName }
    const result = await once(() => run((app) => app.saveFriend(draft), 'Saved'))
    if (result?.ok) onClose()
  }

  const remove = async () => {
    const question = `Not everything with ${friend.name} is settled. Remove them anyway? Their bills are kept.`
    if (isUnsettled && !window.confirm(question)) return
    const result = await once(() => run((app) => app.setFriendRemoved(friend.id, true)))
    if (!result?.ok) return
    toastWithUndo(`${friend.name} removed`, () =>
      run((app) => app.setFriendRemoved(friend.id, false)),
    )
    onRemoved()
  }

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title={`Edit ${friend.name}`}
      description="A new name shows on every bill they are on."
    >
      {isOpen && (
        <form onSubmit={save} className="flex flex-col gap-3">
          <MoneyField label="Name">
            <Input name="name" defaultValue={friend.name} autoComplete="off" />
          </MoneyField>
          <MoneyField label="PayNow name (optional)">
            <Input name="paynowName" defaultValue={friend.paynowName ?? ''} autoComplete="off" />
          </MoneyField>
          <p className="type-caption">The name your bank shows when they pay you.</p>
          <MoneyFormError message={error} />
          <Button type="submit" size="block" disabled={isBusy}>
            Save
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            disabled={isBusy}
            onClick={remove}
          >
            Remove friend
          </Button>
        </form>
      )}
    </Sheet>
  )
}
