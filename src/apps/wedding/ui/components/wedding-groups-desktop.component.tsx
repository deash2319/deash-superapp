'use client'

import { useId } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { cn } from '@/lib/utils'
import { CATEGORY_KINDS, CATEGORY_NAME_MAX_LENGTH } from '../../domain/wedding.constants'
import type { WeddingGroups } from '../hooks/use-wedding-groups.hook'
import { useWeddingSidePanel } from '../hooks/use-wedding-side-panel.hook'
import { WeddingChoice } from './wedding-choice.component'
import { KIND_LABELS, peopleText, WeddingGroupEditor } from './wedding-group-editor.component'
import { WeddingGuestViews } from './wedding-guest-views.component'
import { WeddingSidePanel } from './wedding-side-panel.component'

/**
 * Guests → Groups on a laptop (ADR-0021): the "new group" line above a table of groups, in the
 * phone's order, and the group picked in a panel beside it to rename, change kind or delete.
 */
export const WeddingGroupsDesktop = ({ groups: state }: { groups: WeddingGroups }) => {
  const id = useId()
  const { data, newName, setNewName, newKind, setNewKind, addError, counts, groups, add } = state
  const panel = useWeddingSidePanel()
  const open = groups.find((group) => group.id === panel.openKey) ?? null

  return (
    <main
      data-desktop
      className="flex flex-1 flex-col gap-5 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8"
    >
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4">
        <h1 className="wedding-display text-[40px] leading-none font-semibold">Groups</h1>
        <WeddingGuestViews current="/wedding/guests/groups" className="w-96 px-0 pb-0" />
      </header>

      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <form onSubmit={add} noValidate className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={`${id}-new`} className="sr-only">
                New group
              </label>
              <Input
                id={`${id}-new`}
                value={newName}
                maxLength={CATEGORY_NAME_MAX_LENGTH}
                placeholder="New group, like Commotion"
                autoComplete="off"
                onChange={(event) => setNewName(event.target.value)}
                className="h-11 min-w-60 flex-1 text-base"
              />
              <div role="group" aria-label="New group kind" className="flex gap-1.5">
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
              <Button type="submit" className="h-11 rounded-full px-5">
                Add group
              </Button>
            </div>
            {addError && (
              <p role="alert" className="text-sm text-destructive">
                {addError}
              </p>
            )}
          </form>

          <div className="overflow-x-auto rounded-[14px] border border-input bg-card">
            <table aria-label="Groups" className="w-full min-w-[26rem] text-left text-sm">
              <thead className="bg-secondary text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="w-[55%] px-4 py-2.5 font-semibold">
                    Group
                  </th>
                  <th scope="col" className="w-[20%] px-2 py-2.5 font-semibold">
                    Kind
                  </th>
                  <th scope="col" className="px-2 py-2.5 pr-4 font-semibold">
                    People
                  </th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const isOpen = panel.openKey === group.id
                  return (
                    <tr
                      key={group.id}
                      className={cn('border-b last:border-0', isOpen && 'bg-muted/60')}
                    >
                      <th scope="row" className="px-4 font-normal">
                        <button
                          id={`group-row-${group.id}`}
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => panel.pick(group.id, `group-row-${group.id}`)}
                          className={cn(
                            'wedding-display min-h-12 rounded-md text-left text-[21px] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                            isOpen && 'text-(--wedding-link) underline underline-offset-4',
                          )}
                        >
                          {group.name}
                        </button>
                      </th>
                      <td className="px-2 text-muted-foreground">{KIND_LABELS[group.kind]}</td>
                      <td className="px-2 pr-4">{peopleText(counts.get(group.id) ?? 0)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {open && (
          <WeddingSidePanel
            title={open.name}
            focusKey={open.id}
            onClose={panel.close}
            askingAbout={panel.isAsking ? open.name : null}
            onKeepEditing={panel.keepEditing}
            onDiscard={() => panel.discard()}
            className="w-[22rem] shrink-0"
          >
            <WeddingGroupEditor
              key={open.id}
              group={open}
              others={data.categories.filter((each) => each.id !== open.id)}
              count={counts.get(open.id) ?? 0}
              onDone={panel.close}
              onDirtyChange={panel.setIsDirty}
            />
          </WeddingSidePanel>
        )}
      </div>
    </main>
  )
}
