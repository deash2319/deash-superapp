'use client'

import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { hasFriendNamed, type Friend } from '../../domain/money-friend.entity'
import type { TypedFriend } from '../../domain/money-typed-friend.entity'
import { cleanText } from '../../domain/money-text.entity'
import { MAX_NAME_LENGTH } from '../../domain/money.constants'

/** Asks before a second friend of the same name; two people can have one. */
export const isSecondOneMeant = (friends: readonly Friend[], name: string, exceptId?: string) =>
  !hasFriendNamed(friends, name, exceptId) ||
  window.confirm(`There is already a ${name.trim()}. Save another one?`)

type MoneyNewFriendProps = {
  /** Everyone there is, with the ones typed just now. */
  friends: readonly Friend[]
  label: string
  /** What is typed and not added yet, or null while it is only a button. */
  typing: string | null
  onTyping: (name: string | null) => void
  onAdd: (friend: TypedFriend) => void
}

/** A button that turns into a name field. What is added is saved with the form around it. */
export const MoneyNewFriend = ({
  friends,
  label,
  typing,
  onTyping,
  onAdd,
}: MoneyNewFriendProps) => {
  const [hasProblem, setHasProblem] = useState(false)
  if (typing === null) {
    return (
      <button
        type="button"
        onClick={() => onTyping('')}
        className="flex h-11 items-center gap-1.5 rounded-full border border-dashed border-input px-4 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <PlusIcon aria-hidden className="size-4" />
        {label}
      </button>
    )
  }

  const add = () => {
    if (typing.trim() === '') return onTyping(null)
    const name = cleanText(typing, MAX_NAME_LENGTH)
    setHasProblem(name === null)
    if (name === null || !isSecondOneMeant(friends, name)) return
    onAdd({ id: crypto.randomUUID(), name })
    onTyping(null)
  }

  return (
    <div className="flex w-full flex-col gap-1">
      <div className="flex gap-2">
        <Input
          autoFocus
          aria-label="Friend’s name"
          placeholder="Name"
          autoComplete="off"
          value={typing}
          onChange={({ target }) => onTyping(target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            // Adds the friend instead of sending the form around it.
            event.preventDefault()
            add()
          }}
        />
        <Button type="button" variant="secondary" onClick={add}>
          Add
        </Button>
      </div>
      {hasProblem && (
        <p role="alert" className="text-sm text-destructive">
          A name has at most {MAX_NAME_LENGTH} letters.
        </p>
      )}
    </div>
  )
}
