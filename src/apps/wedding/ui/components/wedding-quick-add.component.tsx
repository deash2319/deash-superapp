'use client'

import { useId, useState, type FormEvent } from 'react'
import { cn } from '@/lib/utils'
import { Input } from '@/lib/ui/input'
import {
  DINNER_PLANS,
  DINNER_PLAN_LABELS,
  SIDES,
  SIDE_LABELS,
  type DinnerPlan,
  type Side,
} from '../../domain/wedding.constants'
import type { Category } from '../../domain/wedding-category.entity'
import { parseNames } from '../../domain/wedding-dinner.entity'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingChoice, WeddingChoiceGroup } from './wedding-choice.component'

const NEW_GROUP = 'new'

const SELECT =
  'h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** "Add 1 person", "Add 12 people". */
export const addLabel = (count: number) =>
  count === 1 ? 'Add 1 person' : count === 0 ? 'Add people' : `Add ${count} people`

/**
 * Pastes or types several names at once (one a line, or with commas, list numbers are fine), all
 * on one side, in one group and with one dinner plan. Each becomes a person on their own; couples
 * and families are put together on the guest form.
 */
export const WeddingQuickAdd = ({
  categories,
  onDone,
  className,
}: {
  categories: Category[]
  onDone: () => void
  /** Replaces the phone's side margins, for the desktop layout (ADR-0021). */
  className?: string
}) => {
  const id = useId()
  const { run } = useWeddingStore()
  const [text, setText] = useState('')
  const [side, setSide] = useState<Side>('deon')
  const [group, setGroup] = useState('')
  const [newGroup, setNewGroup] = useState('')
  const [plan, setPlan] = useState<DinnerPlan>('in')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const names = parseNames(text)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (names.length === 0) return setError('Type or paste at least one name.')
    if (group === NEW_GROUP && !newGroup.trim()) return setError('Give the new group a name.')
    setError(null)
    setIsSaving(true)
    const created: { id: string | null } = { id: group && group !== NEW_GROUP ? group : null }
    const groupReady =
      group !== NEW_GROUP ||
      (await run(async (app) => {
        const result = await app.saveCategory({ id: null, name: newGroup })
        if (result.ok) created.id = result.value.id
        return result
      }))
    const added =
      groupReady &&
      (await run(
        (app) => app.addGuests({ names, side, categoryId: created.id, plan }),
        names.length === 1 ? `Added ${names[0]}` : `Added ${names.length} people`,
      ))
    setIsSaving(false)
    if (added) {
      setText('')
      onDone()
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Add people"
      className={cn(
        'mx-6 flex flex-col rounded-[18px] border border-input bg-card px-4 pt-1 pb-4',
        className,
      )}
    >
      <label
        htmlFor={`${id}-names`}
        className="mt-3 mb-1.5 text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
      >
        Names
      </label>
      <textarea
        id={`${id}-names`}
        value={text}
        rows={4}
        placeholder={'One a line, or with commas\nMeena\nDelynn, Li Yun'}
        onChange={(event) => setText(event.target.value)}
        className="rounded-xl border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />

      <WeddingChoiceGroup label="Whose list">
        {SIDES.map((option) => (
          <WeddingChoice key={option} pressed={side === option} onClick={() => setSide(option)}>
            {SIDE_LABELS[option]}
          </WeddingChoice>
        ))}
      </WeddingChoiceGroup>

      <label
        htmlFor={`${id}-group`}
        className="mt-4 mb-1.5 text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
      >
        Group
      </label>
      <select
        id={`${id}-group`}
        value={group}
        onChange={(event) => setGroup(event.target.value)}
        className={SELECT}
      >
        <option value="">No group</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
        <option value={NEW_GROUP}>New group…</option>
      </select>
      {group === NEW_GROUP && (
        <>
          <label htmlFor={`${id}-new-group`} className="sr-only">
            New group name
          </label>
          <Input
            id={`${id}-new-group`}
            value={newGroup}
            autoComplete="off"
            placeholder="Group name, like SAICO"
            onChange={(event) => setNewGroup(event.target.value)}
            className="mt-2 rounded-xl bg-background"
          />
        </>
      )}

      <WeddingChoiceGroup label="For dinner">
        {DINNER_PLANS.map((option) => (
          <WeddingChoice key={option} pressed={plan === option} onClick={() => setPlan(option)}>
            {DINNER_PLAN_LABELS[option]}
          </WeddingChoice>
        ))}
      </WeddingChoiceGroup>

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isSaving}
        className="mt-4 h-12 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {addLabel(names.length)}
      </button>
    </form>
  )
}
