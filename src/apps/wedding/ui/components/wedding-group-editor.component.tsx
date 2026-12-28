'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import {
  CATEGORY_KINDS,
  CATEGORY_NAME_MAX_LENGTH,
  type CategoryKind,
} from '../../domain/wedding.constants'
import { sameCategoryName, type Category } from '../../domain/wedding-category.entity'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingChoice } from './wedding-choice.component'

export const KIND_LABELS: Record<CategoryKind, string> = { circle: 'Circle', role: 'Role' }

export const peopleText = (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`

/** "There's already a group called SAICO.", or null when the name is free. */
export const takenText = (name: string, others: readonly Category[]) => {
  const same = others.find((category) => sameCategoryName(category.name, name))
  return same ? `There’s already a group called ${same.name}.` : null
}

type EditorProps = {
  group: Category
  others: Category[]
  count: number
  onDone: () => void
  /** Told whenever the name or kind start or stop differing from the saved ones (R7). */
  onDirtyChange?: (isDirty: boolean) => void
}

/** Rename a group, make it a circle or a role, or delete it (its people stay on the list). */
export const WeddingGroupEditor = ({
  group,
  others,
  count,
  onDone,
  onDirtyChange,
}: EditorProps) => {
  const id = useId()
  const { run } = useWeddingStore()
  const [name, setName] = useState(group.name)
  const [kind, setKind] = useState(group.kind)
  const [error, setError] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const isDirty = name !== group.name || kind !== group.kind
  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('Give the group a name.')
    const taken = takenText(name, others)
    if (taken) return setError(taken)
    setError(null)
    if (await run((app) => app.saveCategory({ id: group.id, name, kind }), 'Group saved')) onDone()
  }

  const remove = async () => {
    if (await run((app) => app.deleteCategory(group.id), `Deleted ${group.name}`)) onDone()
  }

  return (
    <form
      aria-label={`Edit ${group.name}`}
      onSubmit={save}
      noValidate
      className="flex flex-col gap-3 pb-4"
    >
      <label
        htmlFor={`${id}-name`}
        className="text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
      >
        Name
      </label>
      <Input
        id={`${id}-name`}
        value={name}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        autoComplete="off"
        onChange={(event) => setName(event.target.value)}
        className="h-11 text-base"
      />
      <div role="group" aria-label="Kind" className="flex gap-2">
        {CATEGORY_KINDS.map((each) => (
          <WeddingChoice
            key={each}
            size="chip"
            pressed={kind === each}
            onClick={() => setKind(each)}
          >
            {KIND_LABELS[each]}
          </WeddingChoice>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        A circle is where we know them from (SAICO, uni). A role is what they are to us (best man,
        VIP).
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" className="h-11 px-6">
          Save
        </Button>
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className="h-11 text-sm font-semibold text-(--wedding-earth) underline underline-offset-4"
        >
          Delete group
        </button>
      </div>
      {isConfirming && (
        <div
          role="alertdialog"
          aria-label={`Delete ${group.name}?`}
          className="flex flex-col gap-3 rounded-xl border border-input p-3"
        >
          <p className="text-sm">
            {`Delete “${group.name}”? Its ${peopleText(count)} stay on the list.`}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              onClick={() => void remove()}
            >
              Delete
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="h-11"
              onClick={() => setIsConfirming(false)}
            >
              Keep
            </Button>
          </div>
        </div>
      )}
    </form>
  )
}
