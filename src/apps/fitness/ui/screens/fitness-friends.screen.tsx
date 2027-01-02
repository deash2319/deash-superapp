'use client'

import { ClipboardPasteIcon, RefreshCwIcon, UserRoundPlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { EmptyState, ErrorState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import type { Friend } from '../../domain/fitness-friend-link.entity'
import { liveFriends, type FriendsApp } from '../../server/fitness-friend.client'
import type { FriendsStart } from '../../server/fitness-friend.queries'
import { FriendCardView } from '../components/fitness-friend-card.component'
import { FriendInviteSheet } from '../components/fitness-friend-invite-sheet.component'
import { FriendPasteSheet } from '../components/fitness-friend-paste-sheet.component'
import { FriendRemoveSheet } from '../components/fitness-friend-remove-sheet.component'
import { FriendSharingCard } from '../components/fitness-friend-sharing.component'
import { useFriends } from '../hooks/use-fitness-friends.hook'
import { useSharing } from '../hooks/use-fitness-sharing.hook'

type OpenSheet = 'invite' | 'paste' | null

const Friends = ({ app, start }: { app: FriendsApp; start: FriendsStart }) => {
  const { friends, isReading, hasFailed, refresh, remove } = useFriends(
    app,
    start.viewerId,
    start.friends,
  )
  const sharing = useSharing(app, start.sharing)
  const [sheet, setSheet] = useState<OpenSheet>(null)
  const [leaving, setLeaving] = useState<Friend | null>(null)
  const close = () => setSheet(null)

  return (
    <div className="flex flex-col gap-6">
      <GlassPanel className="flex items-center justify-between gap-2">
        <h1 className="type-title">Friends</h1>
        {friends.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Refresh"
            disabled={isReading}
            onClick={() => void refresh()}
          >
            <RefreshCwIcon className={cn(isReading && 'motion-safe:animate-spin')} />
          </Button>
        )}
      </GlassPanel>

      {hasFailed && friends.length > 0 && (
        <p role="status" className="type-caption">
          Could not refresh. Check your connection and try again.
        </p>
      )}
      {friends.length > 0 ? (
        <ul aria-label="Friends" aria-busy={isReading} className="flex flex-col gap-3">
          {friends.map((friend) => (
            <FriendCardView
              key={friend.id}
              friend={friend}
              onOptions={() => setLeaving({ id: friend.id, name: friend.name })}
            />
          ))}
        </ul>
      ) : (
        <GlassPanel>
          <EmptyState
            title="See how your friends’ day is going"
            message="For friends who have a fitness app of their own. Send one an invite, or paste theirs."
          />
        </GlassPanel>
      )}

      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => setSheet('invite')}>
          <UserRoundPlusIcon />
          Invite a friend
        </Button>
        <Button className="flex-1" variant="secondary" onClick={() => setSheet('paste')}>
          <ClipboardPasteIcon />
          Paste an invite
        </Button>
      </div>

      <GlassPanel>
        <FriendSharingCard sharing={sharing} />
      </GlassPanel>

      <FriendInviteSheet open={sheet === 'invite'} onClose={close} app={app} sharing={sharing} />
      <FriendPasteSheet
        open={sheet === 'paste'}
        onClose={close}
        app={app}
        sharing={sharing}
        onConnected={() => {
          close()
          void refresh()
        }}
      />
      <FriendRemoveSheet friend={leaving} onRemove={remove} onClose={() => setLeaving(null)} />
    </div>
  )
}

type FriendsScreenProps = {
  /** Null when signed out. */
  start: FriendsStart | null
  /** Makes my card as friends get it; it needs Macros too, so the route passes it in. */
  preview: FriendsApp['preview']
  /** Tests: the server's part, held in memory. */
  app?: FriendsApp
}

/** Friends with apps of their own, how their day is going, and what they see of me (ADR-0029). */
export const FitnessFriendsScreen = ({ start, preview, app: given }: FriendsScreenProps) => {
  const app = useMemo(() => given ?? liveFriends(preview), [given, preview])
  if (!start) {
    return (
      <ErrorState
        title="Could not load your friends"
        message="Check that you are signed in and online, then open this page again."
      />
    )
  }
  return <Friends app={app} start={start} />
}
