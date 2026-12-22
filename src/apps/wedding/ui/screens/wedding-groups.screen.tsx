'use client'

import { useId, useMemo, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { cn } from '@/lib/utils'
import {
  CATEGORY_KINDS,
  CATEGORY_NAME_MAX_LENGTH,
  type CategoryKind,
} from '../../domain/wedding.constants'
import { sameCategoryName, type Category } from '../../domain/wedding-category.entity'
import { WeddingChoice } from '../components/wedding-choice.component'
import { WeddingGuestViews } from '../components/wedding-guest-views.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const KIND_LABELS: Record<CategoryKind, string> = { circle: 'Circle', role: 'Role' }

const peopleText = (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`

/** "There's already a group called SAICO.", or null when the name is free. */
const takenText = (name: string, others: readonly Category[]) => {
  const same = others.find((category) => sameCategoryName(category.name, name))
  return same ? `There’s already a group called ${same.name}.` : null
}

type EditorProps = { group: Category; others: Category[]; count: number; onDone: () => void }

/** Rename a group, make it a circle or a role, or delete it (its people stay on the list). */
const GroupEditor = ({ group, others, count, onDone }: EditorProps) => {
  const id = useId()
  const { run } = useWeddingStore()
  const [name, setName] = useState(group.name)
  const [kind, setKind] = useState(group.kind)
  const [error, setError] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)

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

/**
 * Guests → Groups: every group with how many people are in it. Add one, rename it, mark it a
 * circle or a role, or delete it; deleting keeps its people on the list (ADR-0019).
 */
export const WeddingGroupsScreen = () => {
  const id = useId()
  const { data, run } = useWeddingStore()
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState<CategoryKind>('circle')
  const [addError, setAddError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const byGroup = new Map<string, number>()
    data.guestCategories.forEach((link) =>
      byGroup.set(link.categoryId, (byGroup.get(link.categoryId) ?? 0) + 1),
    )
    return byGroup
  }, [data.guestCategories])
  const groups = [...data.categories].sort(
    (a, b) =>
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!newName.trim()) return setAddError('Type the group’s name first.')
    const taken = takenText(newName, data.categories)
    if (taken) return setAddError(taken)
    setAddError(null)
    const name = newName
    if (
      await run(
        (app) => app.saveCategory({ id: null, name, kind: newKind }),
        `Added ${name.trim()}`,
      )
    ) {
      setNewName('')
      setNewKind('circle')
    }
  }

  return (
    <main className="flex flex-1 flex-col pb-24">
      <WeddingPageHeader kicker="Guests" title="Groups" />
      <WeddingGuestViews current="/wedding/guests/groups" />

      <form onSubmit={add} noValidate className="flex flex-col gap-2 px-6 py-3">
        <label htmlFor={`${id}-new`} className="sr-only">
          New group
        </label>
        <div className="flex gap-2">
          <Input
            id={`${id}-new`}
            value={newName}
            maxLength={CATEGORY_NAME_MAX_LENGTH}
            placeholder="New group, like Commotion"
            autoComplete="off"
            onChange={(event) => setNewName(event.target.value)}
            className="h-11 flex-1 text-base"
          />
          <Button type="submit" className="h-11" aria-label="Add group">
            Add
          </Button>
        </div>
        <div role="group" aria-label="New group kind" className="flex gap-2">
          {CATEGORY_KINDS.map((each) => (
            <WeddingChoice
              key={each}
              size="chip"
              pressed={newKind === each}
              onClick={() => setNewKind(each)}
            >
              {KIND_LABELS[each]}
            </WeddingChoice>
          ))}
        </div>
        {addError && (
          <p role="alert" className="text-sm text-destructive">
            {addError}
          </p>
        )}
      </form>

      <p className="px-6 pt-2 text-xs tracking-[0.12em] text-muted-foreground uppercase">
        {`${groups.length} ${groups.length === 1 ? 'group' : 'groups'}`}
      </p>
      <ul aria-label="Groups" className="flex flex-col divide-y divide-border px-6">
        {groups.map((group) => {
          const count = counts.get(group.id) ?? 0
          const isOpen = openId === group.id
          return (
            <li key={group.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : group.id)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
              >
                <span className="wedding-display min-w-0 flex-1 truncate text-xl font-semibold">
                  {group.name}
                </span>
                {group.kind === 'role' && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">
                    Role
                  </span>
                )}
                <span className={cn('text-sm text-muted-foreground')}>{peopleText(count)}</span>
              </button>
              {isOpen && (
                <GroupEditor
                  group={group}
                  others={data.categories.filter((each) => each.id !== group.id)}
                  count={count}
                  onDone={() => setOpenId(null)}
                />
              )}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
