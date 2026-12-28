'use client'

import { useId } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { cn } from '@/lib/utils'
import { CATEGORY_KINDS, CATEGORY_NAME_MAX_LENGTH } from '../../domain/wedding.constants'
import type { WeddingGroups } from '../hooks/use-wedding-groups.hook'
import { WeddingChoice } from './wedding-choice.component'
import { KIND_LABELS, peopleText, WeddingGroupEditor } from './wedding-group-editor.component'
import { WeddingGuestViews } from './wedding-guest-views.component'
import { WeddingPageHeader } from './wedding-page-header.component'

/**
 * Guests → Groups on a phone: every group with how many people are in it. Add one, rename it,
 * mark it a circle or a role, or delete it; deleting keeps its people on the list (ADR-0019).
 */
export const WeddingGroupsPhone = ({ groups: state }: { groups: WeddingGroups }) => {
  const id = useId()
  const {
    data,
    newName,
    setNewName,
    newKind,
    setNewKind,
    addError,
    openId,
    setOpenId,
    counts,
    groups,
    add,
  } = state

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
                <WeddingGroupEditor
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
