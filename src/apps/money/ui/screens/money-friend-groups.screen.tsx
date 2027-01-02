'use client'

import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { MoneyFriendAvatar } from '../components/money-friend-avatar.component'
import {
  MoneyFriendGroupSheet,
  type FriendGroupSheetTarget,
} from '../components/money-friend-group-sheet.component'
import { MoneyPageHeader } from '../components/money-page-header.component'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

/** More than this would push the name off a phone. */
const SHOWN_AVATARS = 3

/** Groups of friends, to add them all to a bill at once. */
export const MoneyFriendGroupsScreen = () => {
  const { data } = useMoneyStore()
  const [target, setTarget] = useState<FriendGroupSheetTarget>(null)
  const { groups, friends } = data.friends
  return (
    <div className="flex flex-col gap-4">
      <MoneyPageHeader title="Groups" back={{ href: MONEY_PATHS.friends, label: 'Friends' }} />
      <p className="text-sm text-muted-foreground">
        Shortcuts for picking people. Someone can be in more than one.
      </p>
      <ul className="flex flex-col gap-3">
        {groups.map((group) => {
          const members = friends.filter(({ id }) => group.friendIds.includes(id))
          return (
            <li key={group.id}>
              <Card
                as="button"
                type="button"
                onClick={() => setTarget(group)}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-xl"
                >
                  {group.icon}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{group.name}</span>
                  <span className="type-caption">
                    {members.length === 1 ? '1 person' : `${members.length} people`}
                  </span>
                </span>
                <span className="flex -space-x-1.5">
                  {members.slice(0, SHOWN_AVATARS).map((friend) => (
                    <MoneyFriendAvatar
                      key={friend.id}
                      friend={friend}
                      className="size-7 text-xs ring-2 ring-card"
                    />
                  ))}
                </span>
                <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Card>
            </li>
          )
        })}
      </ul>
      <Button size="block" onClick={() => setTarget('new')}>
        <PlusIcon aria-hidden />
        New group
      </Button>
      <MoneyFriendGroupSheet target={target} onClose={() => setTarget(null)} />
    </div>
  )
}
