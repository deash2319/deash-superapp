import { Suspense } from 'react'
import { FitnessFriendsDesktopScreen, loadFriendsStart } from '@/apps/fitness'
import { previewFriendCardAction } from '@/apps/friend-actions'
import { LoadingState } from '@/lib/ui/states'

const Friends = async () => (
  <FitnessFriendsDesktopScreen start={await loadFriendsStart()} preview={previewFriendCardAction} />
)

const HealthFriendsPage = () => (
  <Suspense fallback={<LoadingState />}>
    <Friends />
  </Suspense>
)

export default HealthFriendsPage
