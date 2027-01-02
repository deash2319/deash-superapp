'use client'

import { GlassPanel } from '@/lib/ui/glass-panel'
import type { FriendsApp } from '../../server/fitness-friend.client'
import type { FriendsStart } from '../../server/fitness-friend.queries'
import { FriendsBoard, type FriendsFrameProps } from '../components/fitness-friends-board.component'

const PhoneFrame = ({ refreshButton, children }: FriendsFrameProps) => (
  <div className="flex flex-col gap-6">
    <GlassPanel className="flex items-center justify-between gap-2">
      <h1 className="type-title">Friends</h1>
      {refreshButton}
    </GlassPanel>
    {children}
  </div>
)

type FriendsScreenProps = {
  /** Null when signed out. */
  start: FriendsStart | null
  /** Makes my card as friends get it; it needs Macros too, so the route passes it in. */
  preview: FriendsApp['preview']
  /** Tests: the server's part, held in memory. */
  app?: FriendsApp
}

/** Friends' days and what they see of me, as Fitness's own tab. */
export const FitnessFriendsScreen = (props: FriendsScreenProps) => (
  <FriendsBoard {...props} Frame={PhoneFrame} />
)
