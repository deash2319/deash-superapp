'use client'

import { AppThemePill } from '@/lib/ui/app-theme'
import { DesktopPage } from '@/lib/ui/desktop-page'
import { SheetsOnTheRight } from '@/lib/ui/sheet'
import type { FriendsApp } from '../../server/fitness-friend.client'
import type { FriendsStart } from '../../server/fitness-friend.queries'
import { FriendsBoard, type FriendsFrameProps } from '../components/fitness-friends-board.component'

/** The same column as on the phone, so a card reads the same on both. */
const LaptopFrame = ({ refreshButton, children }: FriendsFrameProps) => (
  <DesktopPage
    title="Friends"
    titleClassName="text-xl font-medium"
    action={
      <div className="flex items-center gap-2">
        {refreshButton}
        <AppThemePill />
      </div>
    }
  >
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6">{children}</div>
  </DesktopPage>
)

type FriendsScreenProps = {
  /** Null when signed out. */
  start: FriendsStart | null
  /** Makes my card as friends get it; it needs Macros too, so the route passes it in. */
  preview: FriendsApp['preview']
  /** Tests: the server's part, held in memory. */
  app?: FriendsApp
}

/**
 * Friends' days and what they see of me, for a laptop: Health shows it as Friends, as it does
 * Fitness's Plan and Body (ADR-0028).
 */
export const FitnessFriendsDesktopScreen = (props: FriendsScreenProps) => (
  <SheetsOnTheRight>
    <FriendsBoard {...props} Frame={LaptopFrame} />
  </SheetsOnTheRight>
)
